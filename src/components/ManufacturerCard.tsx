import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Award, ArrowRight, BadgeCheck } from 'lucide-react';
import type { Manufacturer } from '../types';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../lib/productImage';

interface ManufacturerCardProps {
  manufacturer: Manufacturer;
}

export const ManufacturerCard: React.FC<ManufacturerCardProps> = ({ manufacturer }) => {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="group rounded-2xl bg-white border border-[#E5E1D8]/80 shadow-xs hover:shadow-xl transition-all duration-500 hover:-translate-y-1 flex flex-col overflow-hidden">
      {/* Brand / Workshop Image */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF9F6]">
        <img
          src={imageFailed || !manufacturer.image ? PRODUCT_IMAGE_PLACEHOLDER : manufacturer.image}
          alt={`${manufacturer.name} workshop and craftsmanship`}
          onError={() => setImageFailed(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        
        {/* City & State Badge */}
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-xs text-[#252525] text-xs font-medium">
          <MapPin className="w-3.5 h-3.5 text-[#C47C58]" />
          <span>{manufacturer.city}, {manufacturer.state}</span>
        </div>

        {/* Verification badge (the schema has no manufacturer rating column). */}
        {manufacturer.isVerified && (
          <div className="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-xs text-xs font-semibold text-emerald-700">
            <BadgeCheck className="w-3.5 h-3.5" />
            <span>Verified</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-6 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#354B3A] font-semibold uppercase tracking-wider mb-2">
            <Award className="w-4 h-4 text-[#C47C58]" />
            <span>{manufacturer.isVerified ? 'Verified Workshop' : 'Independent Workshop'}</span>
          </div>

          <h3 className="font-serif text-xl font-bold text-[#252525] group-hover:text-[#354B3A] transition-colors mb-2">
            {manufacturer.name}
          </h3>

          <p className="text-sm font-medium text-[#354B3A] mb-2">
            {manufacturer.specialization}
          </p>

          <p className="text-xs text-[#777777] line-clamp-2 leading-relaxed">
            {manufacturer.description}
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-[#E5E1D8]/60 flex items-center justify-between">
          <span className="text-xs text-[#777777]">
            <strong className="text-[#252525] font-semibold">{manufacturer.productsCount}</strong> Curated Pieces
          </span>

          <Link
            to={`/explore?manufacturer=${encodeURIComponent(manufacturer.name)}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#354B3A] group-hover:text-[#C47C58] transition-colors"
          >
            <span>Explore Collection</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </div>
  );
};
