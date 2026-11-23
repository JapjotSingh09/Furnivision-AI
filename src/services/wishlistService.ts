import { supabase, isSupabaseConfigured } from '../lib/supabase';

const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

export const wishlistService = {
  /**
   * Fetches all product IDs in a user's wishlist, newest saved first.
   * RLS limits every query to auth.uid() = user_id; the explicit filter keeps
   * callers from accidentally requesting another user's rows.
   */
  async getWishlistProductIds(userId: string): Promise<string[]> {
    if (!isSupabaseConfigured()) return [];

    try {
      const { data, error } = await supabase
        .from('wishlists')
        .select('product_id')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return ((data || []) as Array<{ product_id: string }>).map((row) => row.product_id);
    } catch (err) {
      console.error('Failed to load wishlist from Supabase:', err);
      throw new Error(errorMessage(err, 'Unable to load your wishlist.'));
    }
  },

  /**
   * Adds a product to the signed-in user's wishlist.
   */
  async addToWishlist(userId: string, productId: string) {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured.' };
    }

    try {
      // Same typing workaround used by the other write services: the hand-written
      // Database type is narrower than the generated one supabase-js expects.
      const { error } = await supabase
        .from('wishlists')
        .insert({ user_id: userId, product_id: productId } as any);

      if (error) throw error;
      return { error: null };
    } catch (err) {
      return { error: errorMessage(err, 'Unable to save this piece.') };
    }
  },

  /**
   * Removes a product from the signed-in user's wishlist.
   */
  async removeFromWishlist(userId: string, productId: string) {
    if (!isSupabaseConfigured()) {
      return { error: 'Supabase is not configured.' };
    }

    try {
      const { error } = await supabase
        .from('wishlists')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', productId);

      if (error) throw error;
      return { error: null };
    } catch (err) {
      return { error: errorMessage(err, 'Unable to remove this piece.') };
    }
  },

  /**
   * Toggles a product in the user's wishlist.
   */
  async toggleWishlist(userId: string, productId: string, currentlyWishlisted: boolean) {
    return currentlyWishlisted
      ? this.removeFromWishlist(userId, productId)
      : this.addToWishlist(userId, productId);
  },
};
