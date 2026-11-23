import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ReviewRecord } from '../types/database';

export const reviewService = {
  /**
   * Fetches reviews for a product
   */
  async getReviewsForProduct(productId: string): Promise<ReviewRecord[]> {
    if (!isSupabaseConfigured()) {
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('reviews')
        .select(`
          *,
          user:profiles(id,full_name)
        `)
        .eq('product_id', productId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as ReviewRecord[];
    } catch (err) {
      console.error('Failed to get product reviews:', err);
      return [];
    }
  },

  /**
   * Submits a review
   */
  async createReview(review: {
    user_id: string;
    product_id: string;
    rating: number;
    comment?: string;
  }) {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { data, error } = await supabase
        .from('reviews')
        .insert({
          user_id: review.user_id,
          product_id: review.product_id,
          rating: review.rating,
          comment: review.comment || null,
        } as any)
        .select()
        .single();

      return { data, error };
    } catch (err: any) {
      return { data: null, error: err.message };
    }
  },
};
