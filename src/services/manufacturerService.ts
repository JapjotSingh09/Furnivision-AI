import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ManufacturerRecord } from '../types/database';
import type { Manufacturer } from '../types';
import { mapManufacturerRecordToUI } from '../types';
import { manufacturers as fallbackManufacturers } from '../data/manufacturers';

const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

/**
 * Columns the anon/authenticated roles may read on public manufacturer rows.
 * Private fields (user_id, email, phone, address, owner_name) are deliberately
 * excluded by the column-level grants in supabase/security_phase2.sql.
 */
const SAFE_MANUFACTURER_COLUMNS =
  'id,business_name,city,specialization,description,logo_url,is_verified,created_at';

export const manufacturerService = {
  /**
   * Fetches all publicly visible manufacturers with their live product counts.
   */
  async getManufacturers(): Promise<Manufacturer[]> {
    if (!isSupabaseConfigured()) {
      return fallbackManufacturers;
    }

    try {
      const [manufacturersResult, productsResult] = await Promise.all([
        supabase
          .from('manufacturers')
          .select(SAFE_MANUFACTURER_COLUMNS)
          .order('created_at', { ascending: false }),
        supabase.from('products').select('manufacturer_id').eq('is_active', true),
      ]);

      if (manufacturersResult.error) throw manufacturersResult.error;
      if (productsResult.error) throw productsResult.error;

      const counts = new Map<string, number>();
      ((productsResult.data || []) as Array<{ manufacturer_id: string }>).forEach((row) => {
        counts.set(row.manufacturer_id, (counts.get(row.manufacturer_id) || 0) + 1);
      });

      return ((manufacturersResult.data || []) as ManufacturerRecord[]).map((manufacturer) =>
        mapManufacturerRecordToUI(manufacturer, counts.get(manufacturer.id) || 0)
      );
    } catch (err) {
      console.error('Failed to get manufacturers from Supabase:', err);
      throw new Error(errorMessage(err, 'Unable to load furniture manufacturers.'));
    }
  },

  /**
   * Fetches a single publicly visible manufacturer by ID.
   */
  async getManufacturerById(id: string): Promise<Manufacturer | null> {
    if (!isSupabaseConfigured()) {
      return fallbackManufacturers.find((m) => m.id === id) || null;
    }

    try {
      const { data, error } = await supabase
        .from('manufacturers')
        .select(SAFE_MANUFACTURER_COLUMNS)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      return data ? mapManufacturerRecordToUI(data as ManufacturerRecord) : null;
    } catch (err) {
      console.error('Failed to get manufacturer by id:', err);
      throw new Error(errorMessage(err, 'Unable to load this manufacturer.'));
    }
  },

  /**
   * Fetches the authenticated user's own workshop record (full row via RPC).
   */
  async getManufacturerByUserId(userId: string): Promise<ManufacturerRecord | null> {
    if (!isSupabaseConfigured()) {
      const saved = localStorage.getItem('furnivision_demo_mfr');
      if (saved) return JSON.parse(saved);
      return {
        id: 'demo-mfr-1',
        user_id: userId,
        business_name: 'Royal Heritage Woods',
        owner_name: 'Master Artisan',
        email: 'maker@heritage.in',
        phone: '+91 98765 43210',
        city: 'Saharanpur',
        address: 'Woodcraft Guild Row, Uttar Pradesh',
        description: 'Seasoned Sheesham & Teak Wood Works.',
        specialization: 'Handcrafted Sheesham & Teak Wood Heirloom Furniture',
        logo_url: 'https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?auto=format&fit=crop&w=800&q=80',
        is_verified: true,
        created_at: new Date().toISOString(),
      };
    }

    try {
      const { data, error } = await supabase.rpc('get_my_manufacturer');
      if (error) throw error;
      return (data as ManufacturerRecord | null) ?? null;
    } catch (err) {
      console.error('Failed to fetch manufacturer by user id:', err);
      return null;
    }
  },

  /**
   * Updates safe business details only.
   *
   * `user_id` (ownership) and `is_verified` (verification status) are privileged
   * and are silently dropped here; the database column grants, RLS WITH CHECK
   * and the manufacturer guard trigger remain the authoritative enforcement.
   */
  async updateManufacturer(id: string, updates: Partial<ManufacturerRecord>) {
    const EDITABLE_FIELDS = [
      'business_name', 'owner_name', 'email', 'phone', 'city',
      'address', 'description', 'specialization', 'logo_url',
    ] as const;

    const safeUpdates: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(updates, field)) {
        safeUpdates[field] = updates[field];
      }
    }

    if (Object.keys(safeUpdates).length === 0) {
      return { data: null, error: 'No editable workshop fields were supplied.' };
    }

    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { data, error } = await (supabase as any)
        .from('manufacturers')
        .update({
          ...safeUpdates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select(SAFE_MANUFACTURER_COLUMNS)
        .single();

      return { data, error };
    } catch (err: any) {
      console.error('Failed to update manufacturer:', err);
      return { data: null, error: err.message };
    }
  },
};
