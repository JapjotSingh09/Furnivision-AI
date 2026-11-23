import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { DataError, DataLoading } from '../components/DataStates';
import { useWishlist } from '../context/useWishlist';
import { productService } from '../services/productService';
import type { Product } from '../types';

export const Wishlist: React.FC = () => {
  const {
    wishlistIds,
    wishlistLoading,
    wishlistError,
    refreshWishlist,
    toggleWishlist,
    isWishlisted,
  } = useWishlist();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      // While the account's saved IDs are loading, keep the spinner visible via
      // the derived showLoading flag below.
      if (wishlistLoading) return;

      if (wishlistIds.length === 0) {
        if (active) {
          setProducts([]);
          setError(null);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const savedProducts = await productService.getProductsByIds(wishlistIds);
        if (active) setProducts(savedProducts);
      } catch (err) {
        console.error('Failed to load saved wishlist products:', err);
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load your saved pieces.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProducts();
    return () => {
      active = false;
    };
  }, [wishlistIds, wishlistLoading, reloadKey]);

  const handleRetry = () => {
    refreshWishlist();
    setReloadKey((key) => key + 1);
  };

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Catalog</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-1 block">
              Your Saved Pieces
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
              My Wishlist
            </h1>
            <p className="text-sm text-[#777777] mt-1" aria-live="polite">
              {wishlistIds.length} saved {wishlistIds.length === 1 ? 'piece' : 'pieces'} from
              verified workshops
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors w-fit"
          >
            <span>Discover More Furniture</span>
          </Link>
        </div>

        {wishlistError && (
          <div
            className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            role="alert"
          >
            <span>{wishlistError}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="font-semibold underline underline-offset-2 cursor-pointer w-fit"
            >
              Try again
            </button>
          </div>
        )}

        {error ? (
          <DataError message={error} onRetry={handleRetry} className="my-12" />
        ) : loading || wishlistLoading ? (
          <DataLoading label="Loading your saved pieces…" />
        ) : products.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={isWishlisted(product.id)}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
            {products.length < wishlistIds.length && (
              <p className="text-xs text-[#777777] mt-6">
                Some saved pieces are no longer published by their workshop and are hidden
                from the public marketplace.
              </p>
            )}
          </>
        ) : (
          <div className="bg-white rounded-3xl p-10 sm:p-12 text-center border border-[#E5E1D8] max-w-lg mx-auto my-12">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF1EC] text-[#C47C58] flex items-center justify-center mx-auto mb-4">
              <Heart className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#252525] mb-2">
              Your wishlist is empty
            </h3>
            <p className="text-sm text-[#777777] mb-6">
              Tap the heart on any handcrafted piece to save it here for later.
            </p>
            <Link
              to="/explore"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors"
            >
              Explore Furniture
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
