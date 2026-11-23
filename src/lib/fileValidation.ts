/**
 * Pure, DOM-free file validation shared by the room upload flow and its tests.
 * The Supabase bucket configuration independently enforces the same limits.
 */

export const MAX_ROOM_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB
export const ROOM_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;

export interface FileLike {
  type: string;
  size: number;
}

const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

/** Safe extension derived from MIME type, never from a user-supplied filename. */
export function extensionForMime(mime: string): string {
  return MIME_EXTENSIONS[mime] || 'bin';
}

export function validateRoomImageFile(file: FileLike): { valid: boolean; error?: string } {
  if (!(ROOM_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: 'Invalid file format. Only JPG, PNG, WEBP, and AVIF images are allowed.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: 'This image appears to be empty.' };
  }
  if (file.size > MAX_ROOM_IMAGE_SIZE) {
    return {
      valid: false,
      error: 'File size exceeds 5MB limit. Please upload a compressed image.',
    };
  }
  return { valid: true };
}
