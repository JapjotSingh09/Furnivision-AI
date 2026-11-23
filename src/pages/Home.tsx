import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Compass, 
  Eye, 
  MessageSquare, 
  Sparkles, 
  Ruler, 
  IndianRupee, 
  ArrowRight, 
  CheckCircle2,
  Bot
} from 'lucide-react';
import { Hero } from '../components/Hero';
import { CategoryCard } from '../components/CategoryCard';
import { ProductCard } from '../components/ProductCard';
import { ManufacturerCard } from '../components/ManufacturerCard';
import { DataEmpty, DataError, DataLoading } from '../components/DataStates';
import { productService } from '../services/productService';
import { manufacturerService } from '../services/manufacturerService';
import { useWishlist } from '../context/useWishlist';
import type { Category, Product, Manufacturer } from '../types';

export const Home: React.FC = () => {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [categories, setCategories] = useState<Category[]>([]);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [featuredManufacturers, setFeaturedManufacturers] = useState<Manufacturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const loadHomeData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [cats, prods, mfrs] = await Promise.all([
          productService.getCategories(),
          productService.getTrendingProducts(6),
          manufacturerService.getManufacturers(),
        ]);
        if (isMounted) {
          setCategories(cats);
          setTrendingProducts(prods);
          setFeaturedManufacturers(mfrs.slice(0, 3));
        }
      } catch (err) {
        console.error('Error loading homepage data from Supabase services:', err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load homepage collections.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadHomeData();
    return () => {
      isMounted = false;
    };
  }, [reloadKey]);

  return (
    <div className="flex flex-col">
      {/* SECTION 2: Hero Section */}
      <Hero />

      {error && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        </div>
      )}

      {/* SECTION 3: Explore Categories */}
      <section className="py-16 sm:py-20 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 sm:mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-2 block">
                Collections & Curations
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#252525]">
                Find Furniture for Every Corner
              </h2>
              <p className="text-base text-[#777777] mt-2 max-w-xl">
                Explore our curated furniture collections.
              </p>
            </div>

            <Link
              to="/explore"
              className="mt-4 sm:mt-0 inline-flex items-center gap-2 text-sm font-semibold text-[#354B3A] hover:text-[#C47C58] transition-colors group"
            >
              <span>View All Collections</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Category Cards in Responsive Grid */}
          {loading ? (
            <DataLoading className="py-12" label="Loading collections from Supabase…" />
          ) : categories.length === 0 ? (
            <DataEmpty title="No collections yet" message="Furniture categories will appear here once they are published." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 4: Trending Furniture */}
      <section className="py-16 sm:py-24 bg-white border-y border-[#E5E1D8]/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-2 block">
                Curated Highlights
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#252525]">
                Fresh From the Workshops
              </h2>
              <p className="text-base text-[#777777] mt-2 max-w-xl">
                The newest pieces published by independent Indian workshops.
              </p>
            </div>

            <Link
              to="/explore"
              className="mt-4 sm:mt-0 inline-flex items-center gap-2 text-sm font-semibold text-[#354B3A] hover:text-[#C47C58] transition-colors group"
            >
              <span>Explore the Full Catalog</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Trending Product Cards */}
          {loading ? (
            <DataLoading className="py-12" label="Loading trending pieces…" />
          ) : trendingProducts.length === 0 ? (
            <DataEmpty title="No trending pieces yet" message="Check back soon for new handcrafted arrivals." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {trendingProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={isWishlisted(product.id)}
                  onToggleWishlist={toggleWishlist}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 5: How FurniVision Works */}
      <section className="py-16 sm:py-24 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-2 inline-block">
              Intelligent Home Discovery
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#252525]">
              Your Dream Space, Made Simpler
            </h2>
            <p className="text-base text-[#777777] mt-3">
              Experience a streamlined journey from discovering authentic craftsmanship to visualizing fit in your actual room.
            </p>
          </div>

          {/* Three steps: 3 horizontal cards on desktop, vertical layout on mobile */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 01 */}
            <div className="relative rounded-3xl bg-white p-8 border border-[#E5E1D8]/90 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center group-hover:bg-[#354B3A] group-hover:text-white transition-colors duration-300">
                    <Compass className="w-7 h-7" />
                  </div>
                  <span className="font-serif text-3xl font-bold text-[#E5E1D8] group-hover:text-[#C47C58] transition-colors">
                    01
                  </span>
                </div>

                <h3 className="font-serif text-2xl font-bold text-[#252525] mb-3">
                  Discover
                </h3>

                <p className="text-[#777777] text-base leading-relaxed">
                  Explore furniture from multiple local manufacturers.
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-[#E5E1D8]/60 flex items-center gap-2 text-xs font-semibold text-[#354B3A]">
                <CheckCircle2 className="w-4 h-4 text-[#C47C58]" />
                <span>Verified regional artisans</span>
              </div>
            </div>

            {/* Step 02 */}
            <div className="relative rounded-3xl bg-white p-8 border border-[#E5E1D8]/90 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center group-hover:bg-[#354B3A] group-hover:text-white transition-colors duration-300">
                    <Eye className="w-7 h-7" />
                  </div>
                  <span className="font-serif text-3xl font-bold text-[#E5E1D8] group-hover:text-[#C47C58] transition-colors">
                    02
                  </span>
                </div>

                <h3 className="font-serif text-2xl font-bold text-[#252525] mb-3">
                  Visualize
                </h3>

                <p className="text-[#777777] text-base leading-relaxed">
                  Preview furniture and check whether it fits your room.
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-[#E5E1D8]/60 flex items-center gap-2 text-xs font-semibold text-[#354B3A]">
                <CheckCircle2 className="w-4 h-4 text-[#C47C58]" />
                <span>Accurate spatial proportions</span>
              </div>
            </div>

            {/* Step 03 */}
            <div className="relative rounded-3xl bg-white p-8 border border-[#E5E1D8]/90 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-14 h-14 rounded-2xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center group-hover:bg-[#354B3A] group-hover:text-white transition-colors duration-300">
                    <MessageSquare className="w-7 h-7" />
                  </div>
                  <span className="font-serif text-3xl font-bold text-[#E5E1D8] group-hover:text-[#C47C58] transition-colors">
                    03
                  </span>
                </div>

                <h3 className="font-serif text-2xl font-bold text-[#252525] mb-3">
                  Connect
                </h3>

                <p className="text-[#777777] text-base leading-relaxed">
                  Contact manufacturers directly and make informed decisions.
                </p>
              </div>

              <div className="pt-6 mt-6 border-t border-[#E5E1D8]/60 flex items-center gap-2 text-xs font-semibold text-[#354B3A]">
                <CheckCircle2 className="w-4 h-4 text-[#C47C58]" />
                <span>Transparent workshop pricing</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: AI-Powered Experience */}
      <section className="py-16 sm:py-24 bg-[#354B3A] text-white relative overflow-hidden">
        {/* Subtle decorative background circles */}
        <div className="absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 rounded-full bg-white/5 pointer-events-none blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-24 -mb-24 w-96 h-96 rounded-full bg-[#C47C58]/10 pointer-events-none blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left copy */}
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#FAF1EC] text-xs font-bold uppercase tracking-widest mb-6">
                <Sparkles className="w-3.5 h-3.5 text-[#C47C58]" />
                <span>INTELLIGENT INTERIOR ASSISTANT</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-medium tracking-tight text-white leading-tight mb-6">
                Meet Your AI Furniture Assistant
              </h2>

              <p className="text-emerald-100/85 text-lg leading-relaxed mb-8">
                Tell us your budget, room dimensions and preferred style. Let AI help you discover furniture that matches your needs.
              </p>

              {/* Three small feature highlights */}
              <div className="space-y-4 mb-8">
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-[#FAF1EC]">
                    <Sparkles className="w-4 h-4 text-[#C47C58]" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white text-base">
                      Personalized Recommendations
                    </h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      Analyzes your aesthetic taste, lighting conditions, and existing decor to curate matching items.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-[#FAF1EC]">
                    <IndianRupee className="w-4 h-4 text-[#C47C58]" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white text-base">
                      Budget-Based Suggestions
                    </h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      Tailors full room bundles within your exact financial target without compromising on wood quality.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 text-[#FAF1EC]">
                    <Ruler className="w-4 h-4 text-[#C47C58]" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-white text-base">
                      Smart Furniture Fit Assistance
                    </h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      Calculates clearance paths, walking radius, and doorway fit before placing your order.
                    </p>
                  </div>
                </div>
              </div>

              {/* CTA Button */}
              <Link
                to="/ai-assistant"
                className="inline-flex items-center gap-3 px-8 py-4 rounded-xl bg-[#FAF1EC] text-[#252525] font-semibold text-base hover:bg-white transition-all duration-300 shadow-md group"
              >
                <Bot className="w-5 h-5 text-[#354B3A]" />
                <span>Explore AI Assistant</span>
                <ArrowRight className="w-4 h-4 text-[#C47C58] transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Right: AI Visual Illustration / Interactive Mock Card */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl bg-[#27372B] border border-white/15 p-6 sm:p-8 shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#C47C58] flex items-center justify-center text-white">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">FurniVision AI Engine</div>
                      <div className="text-xs text-emerald-200/60">Spatial & Aesthetic Simulation</div>
                    </div>
                  </div>
                  <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                    Live Analyzer
                  </span>
                </div>

                {/* Mock Prompt / Parameters */}
                <div className="mt-6 space-y-4">
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs">
                    <span className="text-[#C47C58] font-bold uppercase tracking-wider block mb-1">
                      User Scenario
                    </span>
                    <p className="text-white/90 italic">
                      "I have a 14x16 ft living room with warm wooden floors and a budget of ₹85,000. Recommend a statement sofa and coffee table with clean lines."
                    </p>
                  </div>

                  {/* AI Computed Fit Metric Cards */}
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-[10px] text-emerald-200/70 uppercase">Space Match</div>
                      <div className="text-lg font-bold text-white mt-1">96.4%</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-[10px] text-emerald-200/70 uppercase">Total Budget</div>
                      <div className="text-lg font-bold text-[#C47C58] mt-1">₹69,199</div>
                    </div>
                    <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-[10px] text-emerald-200/70 uppercase">Clearance</div>
                      <div className="text-lg font-bold text-white mt-1">42 inches</div>
                    </div>
                  </div>

                  {/* AI Suggested Pair Card */}
                  <div className="p-4 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-4">
                    <img
                      src="https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=300&q=80"
                      alt="Recommended Bouclé Sofa"
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-[#C47C58] bg-[#C47C58]/20 px-2 py-0.5 rounded">
                          Top Match
                        </span>
                        <span className="text-xs text-white/70">Living Space</span>
                      </div>
                      <div className="text-sm font-semibold text-white truncate mt-0.5">
                        Aura Bouclé Sofa + Kanso Teak Table
                      </div>
                      <div className="text-xs text-emerald-200/80 mt-1">
                        Saved ₹15,800 under your ceiling
                      </div>
                    </div>
                    <Link
                      to="/ai-assistant"
                      className="shrink-0 p-2 rounded-xl bg-white/10 text-white hover:bg-white hover:text-[#252525] transition-colors"
                      aria-label="View AI Suggestion"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                {/* Footer bar */}
                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-emerald-200/60">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                    Model: FurniSpatial Vision Engine v2.4
                  </span>
                  <span>Zero Guesswork</span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* SECTION 7: Local Manufacturers */}
      <section className="py-16 sm:py-24 bg-[#F7F5F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-2 block">
                Artisanship & Heritage
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-[#252525]">
                Discover Local Furniture Makers
              </h2>
              <p className="text-base text-[#777777] mt-2 max-w-xl">
                Explore unique furniture collections and connect directly with manufacturers.
              </p>
            </div>

            <Link
              to="/seller"
              className="mt-4 sm:mt-0 inline-flex items-center gap-2 text-sm font-semibold text-[#354B3A] hover:text-[#C47C58] transition-colors group"
            >
              <span>Are you a manufacturer? Join us</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Manufacturer Cards */}
          {loading ? (
            <DataLoading className="py-12" label="Loading verified workshops…" />
          ) : featuredManufacturers.length === 0 ? (
            <DataEmpty title="No workshops listed yet" message="Verified artisan workshops will be showcased here." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {featuredManufacturers.map((manufacturer) => (
                <ManufacturerCard key={manufacturer.id} manufacturer={manufacturer} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
