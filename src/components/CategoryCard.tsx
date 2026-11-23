import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import type { Category } from '../types';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../lib/productImage';

interface CategoryCardProps {
  category: Category;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category }) => {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Link
      to={`/explore?category=${encodeURIComponent(category.name)}`}
      className="group relative flex flex-col rounded-2xl overflow-hidden bg-white border border-[#E5E1D8]/80 shadow-xs hover:shadow-xl transition-all duration-500 hover:-translate-y-1.5 focus:outline-none focus:ring-2 focus:ring-[#354B3A]"
    >
      {/* Category Image */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FAF9F6]">
        <img
          src={imageFailed || !category.image ? PRODUCT_IMAGE_PLACEHOLDER : category.image}
          alt={category.name}
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-108"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-300" />
        
        {/* Item count tag */}
        <div className="absolute top-3.5 left-3.5 bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#252525] shadow-xs">
          {category.itemCount} Designs
        </div>

        {/* Explore Circle Button */}
        <div className="absolute bottom-3.5 right-3.5 w-9 h-9 rounded-full bg-white/95 text-[#252525] flex items-center justify-center shadow-md group-hover:bg-[#354B3A] group-hover:text-white transition-all duration-300">
          <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </div>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between bg-white">
        <div>
          <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#252525] group-hover:text-[#354B3A] transition-colors">
            {category.name}
          </h3>
          <p className="text-xs sm:text-sm text-[#777777] line-clamp-2 mt-1.5 font-normal leading-relaxed">
            {category.description}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E5E1D8]/50 flex items-center text-xs font-semibold text-[#354B3A] group-hover:text-[#C47C58] transition-colors">
          <span>Explore Category</span>
        </div>
      </div>
    </Link>
  );
};
