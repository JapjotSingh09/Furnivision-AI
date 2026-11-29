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
import { AIRecommendationShowcase } from '../components/AIRecommendationShowcase';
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
          productService.getTrendingProducts(12),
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
              {trendingProducts.slice(0, 6).map((product) => (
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
        {/* Decorative greenery / terracotta glow */}
        <div className="absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 rounded-full bg-white/5 pointer-events-none blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-24 -mb-24 w-96 h-96 rounded-full bg-[#C47C58]/10 pointer-events-none blur-3xl" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            {/* Left copy */}
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#FAF1EC] text-[11px] font-bold uppercase tracking-[0.18em] mb-6">
                <Sparkles className="w-3.5 h-3.5 text-[#C47C58]" />
                <span>Intelligent interior discovery</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] leading-tight font-medium tracking-tight text-white mb-5">
                Meet Your AI Furniture Assistant
              </h2>

              <p className="text-emerald-100/85 text-base sm:text-lg leading-relaxed mb-8 max-w-xl">
                Describe your room, style and budget in plain language. FurniVision AI turns it into a
                structured brief, then recommends pieces from the live catalogue — with the exact budget
                you asked for.
              </p>

              <div className="space-y-3 mb-8">
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#C47C58]" />
                  </span>
                  <div>
                    <h4 className="font-semibold text-white text-sm">Intent-aware recommendations</h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      Gemini extracts room, category, material and style from your own words.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <IndianRupee className="w-4 h-4 text-[#C47C58]" />
                  </span>
                  <div>
                    <h4 className="font-semibold text-white text-sm">Your budget, applied exactly</h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      A budget in your prompt overrides the default filter, and the applied ceiling is shown to you.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                  <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                    <Ruler className="w-4 h-4 text-[#C47C58]" />
                  </span>
                  <div>
                    <h4 className="font-semibold text-white text-sm">Room-aware, catalogue-grounded</h4>
                    <p className="text-xs text-emerald-100/70 mt-0.5">
                      Product names, images, prices and availability always come from the database.
                    </p>
                  </div>
                </div>
              </div>

              <Link
                to="/ai-assistant"
                className="inline-flex items-center gap-3 px-7 py-3.5 rounded-xl bg-[#FAF1EC] text-[#252525] font-semibold text-sm hover:bg-white transition-colors shadow-md group"
              >
                <Bot className="w-4 h-4 text-[#354B3A]" />
                Explore AI Recommendations
                <ArrowRight className="w-4 h-4 text-[#C47C58] transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Right: catalogue-grounded sample showcase */}
            <div className="lg:col-span-7">
              <AIRecommendationShowcase products={trendingProducts} loading={loading} />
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
