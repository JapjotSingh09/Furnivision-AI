import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Star, MapPin, Eye } from 'lucide-react';
import type { Product } from '../types';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../lib/productImage';

interface ProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (id: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted = false,
  onToggleWishlist,
}) => {
  const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);

  const handleHeartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product.id);
    }
  };

  const handleCardClick = () => {
    navigate(`/product/${product.id}`);
  };

  return (
    <div
      onClick={handleCardClick}
      className="group cursor-pointer rounded-2xl bg-white border border-[#E5E1D8]/80 shadow-xs hover:shadow-xl transition-all duration-500 hover:-translate-y-1 flex flex-col overflow-hidden"
    >
      {/* Product Image Container */}
      <div className="relative aspect-[4/3] sm:aspect-square w-full overflow-hidden bg-[#FAF9F6]">
        <img
          src={imageFailed || !product.image ? PRODUCT_IMAGE_PLACEHOLDER : product.image}
          alt={product.name}
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
          loading="lazy"
        />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          <span className="bg-[#354B3A] text-white text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full shadow-xs">
            {product.category}
          </span>
          {product.originalPrice && (
            <span className="bg-[#C47C58] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
              Save {Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)}%
            </span>
          )}
        </div>

        {/* Wishlist Heart Icon */}
        <button
          type="button"
          onClick={handleHeartClick}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${
            isWishlisted
              ? 'bg-[#FAF1EC] text-[#C47C58]'
              : 'bg-white/90 backdrop-blur-xs text-[#777777] hover:text-[#C47C58] hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#C47C58]' : ''}`} />
        </button>

        {/* Quick Room Studio preview tag on image hover */}
        <div className="absolute inset-x-3 bottom-3 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <div className="w-full py-2 px-3 rounded-xl bg-white/95 backdrop-blur-md text-[#354B3A] text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md">
            <Eye className="w-3.5 h-3.5" />
            <span>Preview in Room Studio</span>
          </div>
        </div>
      </div>

      {/* Product Information */}
      <div className="p-5 flex flex-col flex-1 justify-between">
        <div>
          {/* Manufacturer & Location */}
          <div className="flex items-center justify-between text-xs text-[#777777] mb-1.5">
            <span className="font-medium text-[#252525]/80 hover:text-[#354B3A] transition-colors">
              {product.manufacturer}
            </span>
            <span className="flex items-center gap-0.5 text-[#777777]/80">
              <MapPin className="w-3 h-3 text-[#C47C58]" />
              {product.manufacturerCity}
            </span>
          </div>

          {/* Product Name */}
          <h3 className="font-serif text-lg font-semibold text-[#252525] group-hover:text-[#354B3A] transition-colors line-clamp-1 mb-2">
            {product.name}
          </h3>

          {/* Rating: only real review aggregates are shown. */}
          <div className="flex items-center gap-1.5 text-xs mb-4">
            {product.reviewCount > 0 ? (
              <>
                <div className="flex items-center text-amber-500">
                  <Star className="w-3.5 h-3.5 fill-amber-400 stroke-amber-500" />
                </div>
                <span className="font-semibold text-[#252525]">
                  {product.rating.toFixed(1)}
                </span>
                <span className="text-[#777777]">
                  ({product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </>
            ) : (
              <span className="text-[#999999]">No reviews yet</span>
            )}
          </div>
        </div>

        {/* Price & Action */}
        <div className="pt-3 border-t border-[#E5E1D8]/60 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-semibold text-[#777777] tracking-wider">Price</span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold text-[#252525]">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              {product.originalPrice && (
                <span className="text-xs text-[#777777] line-through">
                  ₹{product.originalPrice.toLocaleString('en-IN')}
                </span>
              )}
            </div>
          </div>

          <Link
            to={`/product/${product.id}`}
            onClick={(e) => e.stopPropagation()}
            className="px-4 py-2 rounded-xl bg-[#F7F5F0] hover:bg-[#354B3A] text-[#252525] hover:text-white text-xs font-semibold transition-all duration-300 shadow-2xs hover:shadow"
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
};
