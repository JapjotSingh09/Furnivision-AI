import { useContext } from 'react';
import { WishlistContext } from './WishlistDefinition';

export const useWishlist = () => useContext(WishlistContext);
