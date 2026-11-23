import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { extensionForMime, validateRoomImageFile } from '../lib/fileValidation';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const ALLOWED_DOCUMENT_MIME_TYPES = [...ALLOWED_IMAGE_MIME_TYPES, 'application/pdf'];

/** Safe extensions derived from MIME type, never from the user-supplied filename. */
const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};

const extensionFor = (mime: string): string => MIME_EXTENSIONS[mime] || 'bin';

export const storageService = {
  /**
   * Validates image size and MIME type. The bucket configuration independently
   * enforces the same constraints server-side.
   */
  validateImageFile(file: File): { valid: boolean; error?: string } {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: 'Invalid file format. Only JPG, PNG, WEBP, and AVIF images are allowed.',
      };
    }
    if (file.size > MAX_IMAGE_SIZE) {
      return {
        valid: false,
        error: 'File size exceeds 5MB limit. Please upload a compressed image.',
      };
    }
    return { valid: true };
  },

  /** Validation for confidential verification documents (images or PDF). */
  validateDocumentFile(file: File): { valid: boolean; error?: string } {
    if (!ALLOWED_DOCUMENT_MIME_TYPES.includes(file.type)) {
      return {
        valid: false,
        error: 'Invalid file format. Only JPG, PNG, WEBP, AVIF, or PDF documents are allowed.',
      };
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      return { valid: false, error: 'File size exceeds 10MB limit.' };
    }
    return { valid: true };
  },

  /**
   * Uploads a furniture image to the public 'product-images' bucket.
   * Object paths are foldered by manufacturer id so RLS can enforce ownership.
   */
  async uploadProductImage(
    file: File,
    manufacturerId: string
  ): Promise<{ publicUrl: string | null; error: string | null }> {
    const validation = this.validateImageFile(file);
    if (!validation.valid) {
      return { publicUrl: null, error: validation.error || 'Invalid image file' };
    }

    if (!isSupabaseConfigured()) {
      const localUrl = URL.createObjectURL(file);
      return { publicUrl: localUrl, error: null };
    }

    try {
      const fileName = `${manufacturerId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${extensionFor(file.type)}`;

      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('product-images')
        .getPublicUrl(fileName);

      return { publicUrl: urlData.publicUrl, error: null };
    } catch (err: any) {
      console.error('Storage upload error:', err);
      return { publicUrl: null, error: err.message || 'Image upload failed' };
    }
  },

  /** Uploads a workshop logo/banner to the public 'manufacturer-assets' bucket. */
  async uploadManufacturerLogo(
    file: File,
    manufacturerId: string
  ): Promise<{ publicUrl: string | null; error: string | null }> {
    const validation = this.validateImageFile(file);
    if (!validation.valid) {
      return { publicUrl: null, error: validation.error || 'Invalid logo file' };
    }

    if (!isSupabaseConfigured()) {
      const localUrl = URL.createObjectURL(file);
      return { publicUrl: localUrl, error: null };
    }

    try {
      const fileName = `${manufacturerId}/logo-${Date.now()}.${extensionFor(file.type)}`;

      const { error } = await supabase.storage
        .from('manufacturer-assets')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: true,
        });

      if (error) throw error;

      const { data } = supabase.storage
        .from('manufacturer-assets')
        .getPublicUrl(fileName);

      return { publicUrl: data.publicUrl, error: null };
    } catch (err: any) {
      console.error('Logo upload error:', err);
      return { publicUrl: null, error: err.message || 'Logo upload failed' };
    }
  },

  /**
   * Uploads a confidential verification document to the PRIVATE
   * 'verification-documents' bucket. Objects are stored under the signed-in
   * user's id, which is what the storage RLS policies check.
   */
  async uploadVerificationDocument(
    file: File,
    userId: string
  ): Promise<{ path: string | null; error: string | null }> {
    const validation = this.validateDocumentFile(file);
    if (!validation.valid) {
      return { path: null, error: validation.error || 'Invalid document file' };
    }

    if (!isSupabaseConfigured()) {
      return { path: null, error: 'Storage is not configured.' };
    }

    const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${extensionFor(file.type)}`;
    const { error } = await supabase.storage
      .from('verification-documents')
      .upload(fileName, file, { cacheControl: '3600', upsert: false });

    if (error) return { path: null, error: error.message };
    return { path: fileName, error: null };
  },

  /**
   * Creates a short-lived signed URL for a private document. Requires that the
   * current session is allowed to SELECT the object (owner's own folder).
   * Never expose a service-role key to generate these from the browser.
   */
  async createSignedDocumentUrl(
    path: string,
    expiresInSeconds = 300
  ): Promise<{ signedUrl: string | null; error: string | null }> {
    if (!isSupabaseConfigured()) return { signedUrl: null, error: 'Storage is not configured.' };

    const { data, error } = await supabase.storage
      .from('verification-documents')
      .createSignedUrl(path, expiresInSeconds);

    if (error) return { signedUrl: null, error: error.message };
    return { signedUrl: data.signedUrl, error: null };
  },

  /** Removes an object the current user owns (RLS enforces ownership). */
  async deleteDocument(path: string): Promise<{ error: string | null }> {
    if (!isSupabaseConfigured()) return { error: 'Storage is not configured.' };

    const { error } = await supabase.storage
      .from('verification-documents')
      .remove([path]);

    return { error: error ? error.message : null };
  },

  // ---------------------------------------------------------------------------
  // Phase 4: private room photographs
  // ---------------------------------------------------------------------------

  /**
   * Uploads a room photograph to the PRIVATE 'room-images' bucket.
   * Objects live under the signed-in user's id so the bucket RLS policies can
   * enforce ownership. A public URL is deliberately never produced; the
   * returned preview URL is a local browser object URL for this session only.
   */
  async uploadRoomImage(
    file: File,
    userId: string
  ): Promise<{ path: string | null; previewUrl: string | null; error: string | null }> {
    const validation = validateRoomImageFile(file);
    if (!validation.valid) {
      return { path: null, previewUrl: null, error: validation.error || 'Invalid image file' };
    }

    const previewUrl = URL.createObjectURL(file);
    if (!isSupabaseConfigured()) {
      return { path: null, previewUrl, error: null };
    }

    const fileName = `${userId}/${Date.now()}-${Math.random().toString(36).substring(2)}.${extensionForMime(file.type)}`;
    const { error } = await supabase.storage
      .from('room-images')
      .upload(fileName, file, { cacheControl: '3600', upsert: false });

    if (error) return { path: null, previewUrl, error: error.message };
    // The original is preserved as an immutable object; overlays never modify it.
    return { path: fileName, previewUrl, error: null };
  },

  /**
   * Short-lived signed URL for a private room image. Omit in the normal flow —
   * the local object URL is enough for preview and avoids handing out URLs.
   * Used only when a saved image must be restored within the same session.
   */
  async createRoomImageSignedUrl(
    path: string,
    expiresInSeconds = 120
  ): Promise<{ signedUrl: string | null; error: string | null }> {
    if (!isSupabaseConfigured()) return { signedUrl: null, error: 'Storage is not configured.' };

    const { data, error } = await supabase.storage
      .from('room-images')
      .createSignedUrl(path, expiresInSeconds);

    if (error) return { signedUrl: null, error: error.message };
    return { signedUrl: data.signedUrl, error: null };
  },

  /** Removes a room photograph the current user owns (RLS enforces ownership). */
  async deleteRoomImage(path: string): Promise<{ error: string | null }> {
    if (!isSupabaseConfigured()) return { error: 'Storage is not configured.' };

    const { error } = await supabase.storage.from('room-images').remove([path]);
    return { error: error ? error.message : null };
  },
};
