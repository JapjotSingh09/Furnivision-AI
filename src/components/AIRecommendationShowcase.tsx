import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Check, IndianRupee, Layers2, Sparkles } from 'lucide-react';
import { formatINR } from '../../supabase/functions/furnivision-ai/contracts.ts';
import { applyImageFallback } from '../lib/productImage';
import type { Product } from '../types';

interface AIRecommendationShowcaseProps {
  products: Product[];
  loading?: boolean;
}

/** Budget from the illustrative brief. Prices shown are always real catalogue prices. */
const SAMPLE_BRIEF_BUDGET = 85000;
const SAMPLE_SCENARIO =
  'I have a 14x16 ft living room with warm wooden floors and a budget of ₹85,000. Recommend a statement sofa and coffee table with clean lines.';

/**
 * Premium homepage showcase. This is explicitly a SAMPLE SCENARIO, not a live
 * AI run: every product name, image and price comes from the catalogue already
 * loaded by the homepage. No compatibility, clearance or space-match figure is
 * invented — only totals derived from real prices are displayed.
 */
export const AIRecommendationShowcase: React.FC<AIRecommendationShowcaseProps> = ({
  products,
  loading = false,
}) => {
  const sofa = products.find(
    (product) => /aura|boucl/i.test(product.name) && /sofa|couch/i.test(product.name)
  );
  const table = products.find(
    (product) => /kanso|teak/i.test(product.name) && /table/i.test(product.name)
  );
  const exactPair = Boolean(sofa && table);
  const pair = exactPair ? [sofa!, table!] : products.slice(0, 2);

  const total = pair.reduce((sum, product) => sum + product.price, 0);
  const savings = SAMPLE_BRIEF_BUDGET - total;
  const heroProduct = pair[0];
  const secondaryProduct = pair[1];

  return (
    <div className="relative rounded-[32px] bg-[#27372B] border border-white/15 p-6 sm:p-8 shadow-2xl overflow-hidden">
      <div className="absolute -right-20 -top-24 w-64 h-64 rounded-full bg-[#C47C58]/15 blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative flex items-center justify-between pb-4 border-b border-white/10 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-[#C47C58] flex items-center justify-center text-white">
            <Sparkles className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">FurniVision AI · Sample Scenario</div>
            <div className="text-[11px] text-emerald-200/60">Catalogue-grounded illustration</div>
          </div>
        </div>
        <span className="shrink-0 text-[10px] px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[#FAF1EC] font-bold uppercase tracking-wider">
          Preview
        </span>
      </div>

      {/* Prompt */}
      <div className="relative mt-5 p-4 rounded-2xl bg-white/5 border border-white/10">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C47C58] block mb-1.5">
          Sample user brief
        </span>
        <p className="text-xs sm:text-[13px] leading-relaxed text-white/85 italic">“{SAMPLE_SCENARIO}”</p>
      </div>

      {loading ? (
        <div className="mt-5 animate-pulse space-y-4" aria-label="Loading sample recommendation">
          <div className="h-44 rounded-2xl bg-white/5 border border-white/10" />
          <div className="h-16 rounded-2xl bg-white/5 border border-white/10" />
        </div>
      ) : !heroProduct ? (
        <div className="mt-5 rounded-2xl bg-white/5 border border-white/10 p-6 text-center">
          <p className="text-sm text-white/75">Live catalogue products will appear here once published.</p>
        </div>
      ) : (
        <>
          {/* Large real product preview */}
          <div className="relative mt-5 rounded-2xl overflow-hidden aspect-[16/10] bg-white/5 border border-white/10">
            <img
              src={heroProduct.image}
              alt={heroProduct.name}
              onError={(event) => applyImageFallback(event.currentTarget)}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#27372B]/90 via-transparent to-transparent pointer-events-none" />

            <div className="absolute top-3 left-3 flex flex-wrap gap-2">
              <span className="px-2.5 py-1 rounded-full bg-[#C47C58] text-white text-[10px] font-bold uppercase tracking-wider">
                {exactPair ? 'Top Match' : 'Catalogue Pair'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/90 text-[#354B3A] text-[10px] font-bold uppercase tracking-wider">
                Living Space
              </span>
            </div>

            {secondaryProduct && (
              <Link
                to={`/product/${secondaryProduct.id}`}
                className="absolute bottom-3 right-3 w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border-2 border-white/80 shadow-lg hover:scale-105 transition-transform"
                aria-label={`View ${secondaryProduct.name}`}
              >
                <img
                  src={secondaryProduct.image}
                  alt={secondaryProduct.name}
                  onError={(event) => applyImageFallback(event.currentTarget)}
                  className="w-full h-full object-cover"
                />
              </Link>
            )}

            <div className="absolute bottom-3 left-3 right-28 sm:right-32">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#FAF1EC]/70">
                {heroProduct.category}
              </p>
              <p className="text-sm sm:text-base font-semibold text-white truncate">{heroProduct.name}</p>
              <p className="text-xs text-emerald-100/80">{formatINR(heroProduct.price)}</p>
            </div>
          </div>

          {/* Real, derived metrics — no fabricated AI percentages */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[10px] text-emerald-200/70 uppercase tracking-wider">Verified pieces</div>
              <div className="text-lg font-bold text-white mt-1">{pair.length}</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[10px] text-emerald-200/70 uppercase tracking-wider">Catalogue total</div>
              <div className="text-lg font-bold text-[#C47C58] mt-1">{formatINR(total)}</div>
            </div>
            <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-[10px] text-emerald-200/70 uppercase tracking-wider">Under sample brief</div>
              <div className="text-lg font-bold text-white mt-1">
                {savings > 0 ? formatINR(savings) : '—'}
              </div>
            </div>
          </div>

          {/* Combination card */}
          <div className="mt-4 p-4 rounded-2xl bg-white/10 border border-white/15">
            <div className="flex items-start gap-3">
              <span className="w-8 h-8 shrink-0 rounded-lg bg-white/10 flex items-center justify-center text-[#C47C58]">
                <Layers2 className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FAF1EC]/70">
                  Product combination
                </p>
                <p className="text-sm font-semibold text-white leading-snug">
                  {pair.map((product) => product.name).join(' + ')}
                </p>
                <p className="mt-1.5 text-[11px] text-emerald-100/75 flex items-center gap-1.5 flex-wrap">
                  <IndianRupee className="w-3 h-3 text-[#C47C58]" />
                  {savings > 0
                    ? `${formatINR(savings)} below the sample ₹85,000 brief (computed from catalogue prices)`
                    : 'Totals are computed from live catalogue prices'}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-emerald-200/70 border-t border-white/10 pt-3">
              <Check className="w-3 h-3 text-[#C47C58]" />
              Names, images and prices are read from the live catalogue
            </div>
          </div>
        </>
      )}

      {/* CTA */}
      <Link
        to="/ai-assistant"
        className="relative mt-5 w-full inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-[#FAF1EC] text-[#252525] font-semibold text-sm hover:bg-white transition-colors shadow-md group"
      >
        <Bot className="w-4 h-4 text-[#354B3A]" />
        Explore AI Recommendations
        <ArrowRight className="w-4 h-4 text-[#C47C58] transition-transform group-hover:translate-x-1" />
      </Link>

      <p className="relative mt-3 text-[10px] leading-relaxed text-emerald-100/55 text-center">
        Sample scenario for illustration. Compatibility, clearance and space-match percentages are not
        calculated here — run the assistant for a real AI recommendation.
      </p>
    </div>
  );
};
