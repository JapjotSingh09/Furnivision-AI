import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { EnquiryRecord } from '../types/database';

/** Public-safe manufacturer fields (no email, phone, address, user_id). */
const SAFE_MANUFACTURER_COLUMNS =
  'id,business_name,city,specialization,description,logo_url,is_verified,created_at';

export interface CreateEnquiryInput {
  customer_id: string;
  manufacturer_id: string;
  product_id: string;
  message: string;
}

export const enquiryService = {
  /**
   * Creates a new customer enquiry for a piece
   */
  async createEnquiry(input: CreateEnquiryInput) {
    if (!isSupabaseConfigured()) {
      const demoEnquiries = JSON.parse(localStorage.getItem('furnivision_demo_enquiries') || '[]');
      const newEnquiry: EnquiryRecord = {
        id: 'demo-enq-' + Date.now(),
        customer_id: input.customer_id,
        manufacturer_id: input.manufacturer_id,
        product_id: input.product_id,
        message: input.message,
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      demoEnquiries.push(newEnquiry);
      localStorage.setItem('furnivision_demo_enquiries', JSON.stringify(demoEnquiries));
      return { data: newEnquiry, error: null };
    }

    try {
      // Resolve the workshop from the RLS-visible product itself. A caller can
      // never pair a real product with an unrelated manufacturer, and RLS still
      // decides whether that product is visible to this user at all.
      const { data: productRow, error: productError } = await supabase
        .from('products')
        .select('manufacturer_id')
        .eq('id', input.product_id)
        .maybeSingle();

      if (productError) throw productError;
      const product = productRow as unknown as { manufacturer_id: string } | null;
      if (!product) {
        return { data: null, error: 'This piece is no longer available.' };
      }
      if (product.manufacturer_id !== input.manufacturer_id) {
        return {
          data: null,
          error: 'The workshop and product details do not match. Please reload and try again.',
        };
      }

      const { data, error } = await supabase
        .from('enquiries')
        .insert({
          customer_id: input.customer_id,
          manufacturer_id: product.manufacturer_id,
          product_id: input.product_id,
          message: input.message,
          status: 'pending',
        } as any)
        .select(`
          *,
          product:products(*),
          customer:profiles(id,full_name)
        `)
        .single();

      if (error) throw error;
      return { data: data as unknown as EnquiryRecord, error: null };
    } catch (err: any) {
      console.error('Failed to submit enquiry:', err);
      return { data: null, error: err.message || 'Failed to submit enquiry' };
    }
  },

  /**
   * Fetches all enquiries placed by a specific customer
   */
  async getEnquiriesForCustomer(customerId: string): Promise<EnquiryRecord[]> {
    if (!isSupabaseConfigured()) {
      const demo = JSON.parse(localStorage.getItem('furnivision_demo_enquiries') || '[]');
      return demo.filter((e: EnquiryRecord) => e.customer_id === customerId);
    }

    try {
      const { data, error } = await supabase
        .from('enquiries')
        .select(`
          *,
          product:products(*),
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS})
        `)
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as EnquiryRecord[];
    } catch (err) {
      console.error('Error fetching customer enquiries:', err);
      return [];
    }
  },

  /**
   * Fetches enquiries directed to a manufacturer workshop
   */
  async getEnquiriesForManufacturer(manufacturerId: string): Promise<EnquiryRecord[]> {
    if (!isSupabaseConfigured()) {
      const demo = JSON.parse(localStorage.getItem('furnivision_demo_enquiries') || '[]');
      return demo.length > 0
        ? demo
        : [
            {
              id: 'demo-sample-1',
              customer_id: 'cust-1',
              manufacturer_id: manufacturerId,
              product_id: 'prod-1',
              message: 'Can this sofa be customized in deep olive velvet instead of bouclé?',
              status: 'pending',
              created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
            },
          ];
    }

    try {
      const { data, error } = await supabase
        .from('enquiries')
        .select(`
          *,
          product:products(*),
          customer:profiles(id,full_name)
        `)
        .eq('manufacturer_id', manufacturerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as EnquiryRecord[];
    } catch (err) {
      console.error('Error fetching manufacturer enquiries:', err);
      return [];
    }
  },

  /**
   * Updates status of an enquiry (pending, in_progress, completed, cancelled)
   */
  async updateEnquiryStatus(
    enquiryId: string,
    status: 'pending' | 'in_progress' | 'completed' | 'cancelled'
  ) {
    if (!isSupabaseConfigured()) {
      const demo = JSON.parse(localStorage.getItem('furnivision_demo_enquiries') || '[]');
      const updated = demo.map((e: EnquiryRecord) => (e.id === enquiryId ? { ...e, status } : e));
      localStorage.setItem('furnivision_demo_enquiries', JSON.stringify(updated));
      return { error: null };
    }

    const { error } = await (supabase as any)
      .from('enquiries')
      .update({ status })
      .eq('id', enquiryId);

    return { error };
  },
};
