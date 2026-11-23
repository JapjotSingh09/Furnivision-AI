import { createContext } from 'react';

export interface WishlistContextType {
  wishlistIds: string[];
  toggleWishlist: (id: string) => Promise<void>;
  isWishlisted: (id: string) => boolean;
  wishlistCount: number;
  wishlistLoading: boolean;
  wishlistError: string | null;
  refreshWishlist: () => void;
}

export const WishlistContext = createContext<WishlistContextType>({
  wishlistIds: [],
  toggleWishlist: async () => {},
  isWishlisted: () => false,
  wishlistCount: 0,
  wishlistLoading: false,
  wishlistError: null,
  refreshWishlist: () => {},
});
