import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Sparkles, X } from 'lucide-react';
import type { Product } from '../types';
import { aiService } from '../services/aiService';
import type { ComparisonResponse } from '../../supabase/functions/furnivision-ai/contracts.ts';
import { applyImageFallback } from '../lib/productImage';

interface ComparisonModalProps {
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveProduct?: (productId: string) => void;
}

export const ComparisonModal: React.FC<ComparisonModalProps> = ({
  products,
  isOpen,
  onClose,
  onRemoveProduct,
}) => {
  const [loading, setLoading] = useState(false);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);

  useEffect(() => {
    if (!isOpen || products.length < 2) {
      return;
    }

    let isMounted = true;
    const productIds = products.map((p) => p.id);

    const runCompare = async () => {
      setLoading(true);
      try {
        const res = await aiService.compare(productIds);
        if (isMounted) {
          setComparison(res);
        }
      } catch (err) {
        console.warn('AI comparison failed, falling back to local spec comparison:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void runCompare();

    return () => {
      isMounted = false;
    };
  }, [isOpen, products]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl border border-[#E5E1D8] overflow-hidden my-8 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-[#E5E1D8] flex items-center justify-between bg-[#FAF9F6]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#354B3A] text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif text-xl font-bold text-[#252525]">
                Smart Product Comparison
              </h2>
              <p className="text-xs text-[#777777]">
                Side-by-side comparison using verified catalogue specifications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#777777] hover:text-[#252525] hover:bg-[#E5E1D8]/40 transition-colors cursor-pointer"
            aria-label="Close comparison"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* AI Comparison Synthesis */}
          <div className="rounded-2xl bg-[#FAF1EC] border border-[#C47C58]/20 p-5">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-[#C47C58]" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C47C58]">
                AI Comparison Analysis
              </span>
            </div>
            {loading ? (
              <div className="flex items-center gap-2 text-xs text-[#6D4A37]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C47C58]" />
                Synthesizing design, material, and room suitability differences…
              </div>
            ) : comparison?.aiSummary ? (
              <p className="text-sm text-[#4D3325] leading-relaxed">
                {comparison.aiSummary}
              </p>
            ) : (
              <p className="text-sm text-[#4D3325] leading-relaxed">
                Comparing {products.length} verified pieces across dimensions, price, craftsmanship materials, and availability.
              </p>
            )}
          </div>

          {/* Comparison Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E5E1D8]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E5E1D8]">
                  <th className="p-4 font-bold text-[#777777] uppercase tracking-wider w-40">
                    Feature
                  </th>
                  {products.map((p) => (
                    <th key={p.id} className="p-4 font-semibold text-[#252525] min-w-[200px]">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-serif text-sm font-bold line-clamp-2">{p.name}</span>
                        {onRemoveProduct && products.length > 2 && (
                          <button
                            type="button"
                            onClick={() => onRemoveProduct(p.id)}
                            className="text-[#999999] hover:text-red-600 transition-colors p-1"
                            title="Remove from comparison"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E1D8]">
                {/* Visual / Image row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Visual</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4">
                      <div className="w-28 h-20 rounded-xl overflow-hidden bg-[#F7F5F0] border border-[#E5E1D8]">
                        <img
                          src={p.image}
                          alt={p.name}
                          onError={(e) => applyImageFallback(e.currentTarget)}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Price row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Catalogue Price</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 font-bold text-sm text-[#252525]">
                      ₹{p.price.toLocaleString('en-IN')}
                    </td>
                  ))}
                </tr>

                {/* Category row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Category</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-[#3D3D3D]">
                      {p.category}
                    </td>
                  ))}
                </tr>

                {/* Material row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Material</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-[#3D3D3D]">
                      {p.material || <span className="text-[#999999] italic">Not listed</span>}
                    </td>
                  ))}
                </tr>

                {/* Dimensions row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Dimensions</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-[#3D3D3D]">
                      {p.dimensions || <span className="text-[#999999] italic">Not listed</span>}
                    </td>
                  ))}
                </tr>

                {/* Style row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Design Style</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-[#3D3D3D]">
                      {p.style || <span className="text-[#999999] italic">Craftsman Contemporary</span>}
                    </td>
                  ))}
                </tr>

                {/* Manufacturer row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Workshop</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4 text-[#3D3D3D]">
                      <div>{p.manufacturer}</div>
                      <div className="text-[10px] text-[#777777]">{p.manufacturerCity}</div>
                    </td>
                  ))}
                </tr>

                {/* Stock Status row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Availability</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4">
                      <span
                        className={`inline-block text-[10px] font-semibold px-2.5 py-1 rounded-full ${
                          p.inStock ? 'bg-[#EBF0EC] text-[#354B3A]' : 'bg-neutral-100 text-[#777777]'
                        }`}
                      >
                        {p.stock_status === 'made_to_order'
                          ? 'Made to order'
                          : p.inStock
                          ? 'In stock'
                          : 'Unavailable'}
                      </span>
                    </td>
                  ))}
                </tr>

                {/* Action Link row */}
                <tr>
                  <td className="p-4 font-medium text-[#777777] bg-[#FAF9F6]">Action</td>
                  {products.map((p) => (
                    <td key={p.id} className="p-4">
                      <Link
                        to={`/product/${p.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors"
                      >
                        View Piece <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#E5E1D8] bg-[#FAF9F6] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white border border-[#E5E1D8] text-xs font-semibold text-[#3D3D3D] hover:bg-[#F7F5F0] transition-colors cursor-pointer"
          >
            Close Comparison
          </button>
        </div>
      </div>
    </div>
  );
};
