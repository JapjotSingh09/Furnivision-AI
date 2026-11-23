import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Ruler, 
  Sparkles, 
  Check, 
  ArrowLeft,
  Smartphone,
  Box
} from 'lucide-react';
import { DataError, DataLoading } from '../components/DataStates';
import { applyImageFallback } from '../lib/productImage';
import { productService } from '../services/productService';
import type { Product } from '../types';

export const RoomStudio: React.FC = () => {
  const [searchParams] = useSearchParams();
  const selectedItemId = searchParams.get('item');
  
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [roomLength, setRoomLength] = useState(16);
  const [roomWidth, setRoomWidth] = useState(14);
  const [wallColor, setWallColor] = useState('#F7F5F0');

  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      setLoading(true);
      setError(null);
      try {
        const prods = await productService.getProducts();
        if (isMounted) {
          setProductsList(prods);
          const matched = prods.find((p) => p.id === selectedItemId);
          setSelectedProduct(matched || prods[0] || null);
        }
      } catch (err) {
        console.error('RoomStudio load error:', err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load the furniture catalog.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchCatalog();
    return () => {
      isMounted = false;
    };
  }, [selectedItemId, reloadKey]);

  if (loading) {
    return (
      <div className="py-24 bg-[#F7F5F0] min-h-screen">
        <DataLoading label="Preparing your 3D studio…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-10 bg-[#F7F5F0] min-h-screen">
        <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} className="my-12" />
      </div>
    );
  }

  if (!selectedProduct) {
    return (
      <div className="py-24 bg-[#F7F5F0] min-h-screen flex items-center justify-center">
        <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E1D8] max-w-lg mx-auto">
          <h2 className="font-serif text-2xl font-bold text-[#252525] mb-2">No furniture to preview</h2>
          <p className="text-sm text-[#777777] mb-6">
            Catalogue pieces will appear here once they are available in Supabase.
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors"
          >
            Browse Catalog
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF1EC] border border-[#C47C58]/20 text-[#C47C58] text-xs font-bold uppercase tracking-widest mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>SPATIAL FIT STUDIO</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
                FurniVision Room Studio
              </h1>
              <p className="text-sm text-[#777777] mt-1">
                Calibrate your floorplan, test clearance margins, and visualize furniture to scale before ordering.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => alert('AR Camera mode initiated. Point your mobile device at a clear floor space.')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors shadow-xs cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Launch Mobile AR View</span>
              </button>
            </div>
          </div>
        </div>

        {/* Studio Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Visual Canvas Area (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div 
              className="relative aspect-[16/10] rounded-3xl overflow-hidden border border-[#E5E1D8] shadow-lg flex items-center justify-center transition-colors duration-500"
              style={{ backgroundColor: wallColor }}
            >
              {/* Studio Canvas Scene */}
              <img
                src={selectedProduct.image}
                alt={selectedProduct.name}
                onError={(e) => applyImageFallback(e.currentTarget)}
                className="max-h-[75%] max-w-[75%] object-contain drop-shadow-2xl transition-all duration-500 hover:scale-105"
              />

              {/* Grid / Scale overlay lines */}
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#0000000d_1px,transparent_1px),linear-gradient(to_bottom,#0000000d_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />

              {/* Top Controls Overlay */}
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-xs text-xs font-bold text-[#252525] shadow-xs">
                  {roomLength} ft x {roomWidth} ft Room
                </span>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>96% Optimal Flow</span>
                </span>
              </div>

              {/* Bottom Hotspot bar */}
              <div className="absolute bottom-4 inset-x-4 bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-[#E5E1D8] flex items-center justify-between shadow-md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#354B3A] text-white flex items-center justify-center">
                    <Box className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-sm font-bold text-[#252525]">{selectedProduct.name}</h4>
                    <p className="text-xs text-[#777777]">{selectedProduct.dimensions || 'Standard Scale'}</p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-sm font-bold text-[#354B3A]">
                    ₹{selectedProduct.price.toLocaleString('en-IN')}
                  </span>
                  <span className="block text-[10px] text-[#777777]">{selectedProduct.manufacturer}</span>
                </div>
              </div>
            </div>

            {/* Quick Switcher Carousel */}
            <div className="bg-white p-4 rounded-2xl border border-[#E5E1D8] shadow-2xs">
              <span className="text-xs font-bold uppercase tracking-wider text-[#777777] block mb-3">
                Switch Placed Furniture:
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {productsList.slice(0, 6).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className={`rounded-xl overflow-hidden border-2 p-1 transition-all cursor-pointer ${
                      selectedProduct.id === p.id
                        ? 'border-[#354B3A] bg-[#354B3A]/5 scale-102'
                        : 'border-[#E5E1D8] hover:border-[#777777]'
                    }`}
                  >
                    <img src={p.image} alt={p.name} onError={(e) => applyImageFallback(e.currentTarget)} className="w-full h-12 object-cover rounded-lg mb-1" />
                    <span className="block text-[10px] font-medium text-[#252525] truncate">
                      {p.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Parameters Sidebar (4 cols) */}
          <div className="lg:col-span-4 bg-white rounded-3xl p-6 sm:p-8 border border-[#E5E1D8] shadow-xs flex flex-col justify-between">
            <div>
              <h3 className="font-serif text-xl font-bold text-[#252525] mb-4 flex items-center gap-2">
                <Ruler className="w-5 h-5 text-[#354B3A]" />
                <span>Room Dimensions</span>
              </h3>

              <div className="space-y-5 mb-8">
                <div>
                  <div className="flex justify-between text-xs font-semibold text-[#252525] mb-2">
                    <span>Room Length:</span>
                    <span className="text-[#354B3A]">{roomLength} Feet</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="30"
                    value={roomLength}
                    onChange={(e) => setRoomLength(Number(e.target.value))}
                    className="w-full accent-[#354B3A]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold text-[#252525] mb-2">
                    <span>Room Width:</span>
                    <span className="text-[#354B3A]">{roomWidth} Feet</span>
                  </div>
                  <input
                    type="range"
                    min="8"
                    max="24"
                    value={roomWidth}
                    onChange={(e) => setRoomWidth(Number(e.target.value))}
                    className="w-full accent-[#354B3A]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#252525] mb-2">
                    Wall Hue Simulator:
                  </span>
                  <div className="flex items-center gap-3">
                    {[
                      { name: 'Warm Ivory', color: '#F7F5F0' },
                      { name: 'Pure White', color: '#FFFFFF' },
                      { name: 'Sage Mist', color: '#EBF0EC' },
                      { name: 'Warm Terracotta Tint', color: '#FAF1EC' },
                    ].map((w) => (
                      <button
                        key={w.name}
                        type="button"
                        onClick={() => setWallColor(w.color)}
                        className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                          wallColor === w.color ? 'scale-110 border-[#354B3A]' : 'border-neutral-300'
                        }`}
                        style={{ backgroundColor: w.color }}
                        title={w.name}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Room Diagnostics */}
              <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] space-y-2 text-xs">
                <div className="font-bold text-[#252525] uppercase tracking-wider mb-2">
                  Clearance Assessment
                </div>
                <div className="flex justify-between text-[#777777]">
                  <span>Walking Corridor:</span>
                  <span className="font-semibold text-emerald-700">38 inches (Spacious)</span>
                </div>
                <div className="flex justify-between text-[#777777]">
                  <span>Door Swing Arc:</span>
                  <span className="font-semibold text-emerald-700">Unobstructed</span>
                </div>
                <div className="flex justify-between text-[#777777]">
                  <span>Natural Light Occlusion:</span>
                  <span className="font-semibold text-[#252525]">Low (Ideal window offset)</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-[#E5E1D8]">
              <Link
                to={`/product/${selectedProduct.id}`}
                className="w-full py-3.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2"
              >
                <span>View Full Specifications & Order</span>
              </Link>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
