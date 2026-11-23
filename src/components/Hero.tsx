import React from 'react';
import { Link } from 'react-router-dom';
import { 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Layers, 
  Eye,
  CheckCircle2
} from 'lucide-react';

export const Hero: React.FC = () => {
  return (
    <section className="relative overflow-hidden pt-6 pb-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Copy & Actions (~50% desktop width) */}
          <div className="lg:col-span-6 flex flex-col justify-center max-w-2xl">
            {/* Small Label */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF1EC] border border-[#C47C58]/20 text-[#C47C58] w-fit mb-6">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C47C58] animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-widest">
                DISCOVER YOUR STYLE
              </span>
            </div>

            {/* Main Heading */}
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-medium tracking-tight text-[#252525] leading-[1.15] mb-6">
              See It in Your Space <br className="hidden sm:inline" />
              <span className="italic font-normal text-[#354B3A]">Before</span> You Make It Yours.
            </h1>

            {/* Supporting Text */}
            <p className="text-lg sm:text-xl text-[#777777] leading-relaxed mb-8 font-normal">
              Discover beautiful furniture, explore personalized recommendations, and find the perfect pieces for your home — all in one place.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 mb-10">
              <Link
                to="/explore"
                className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-xl bg-[#354B3A] text-white font-medium hover:bg-[#2B3D2F] transition-all duration-300 shadow-sm hover:shadow group text-base"
              >
                <span>Explore Furniture</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                to="/room-studio"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl border border-[#354B3A]/30 text-[#354B3A] bg-transparent hover:bg-[#354B3A]/5 transition-all duration-300 font-medium text-base group"
              >
                <Eye className="w-4 h-4 text-[#C47C58] transition-transform group-hover:scale-110" />
                <span>Try Room Studio</span>
              </Link>
            </div>

            {/* Small Trust Indicator */}
            <div className="pt-6 border-t border-[#E5E1D8] flex flex-col sm:flex-row sm:items-center gap-4 text-sm text-[#777777]">
              <div className="flex items-center gap-2 text-[#354B3A] font-medium">
                <CheckCircle2 className="w-5 h-5 text-[#354B3A] shrink-0" />
                <span>Discover furniture from local manufacturers.</span>
              </div>
              <div className="hidden sm:flex items-center gap-4 text-xs text-[#777777]/80">
                <span className="w-1 h-1 rounded-full bg-[#E5E1D8]" />
                <span>Zero middlemen markup</span>
                <span className="w-1 h-1 rounded-full bg-[#E5E1D8]" />
                <span>Custom dimensions</span>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual (~50% width) */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-xl lg:max-w-none">
              {/* Main Editorial Image Card */}
              <div className="relative rounded-3xl overflow-hidden shadow-2xl bg-white border border-[#E5E1D8]/80 group">
                <img
                  src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1400&q=85"
                  alt="Modern Scandinavian living room with ivory bouclé sofa, fluted wood coffee table, and handwoven jute rug"
                  className="w-full h-[420px] sm:h-[520px] object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  loading="eager"
                />
                
                {/* Subtle vignette gradient for editorial feel */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/10 pointer-events-none" />

                {/* Studio teaser — no fabricated fit score */}
                <div className="absolute top-5 right-5 bg-white/90 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/40 shadow-sm flex items-center gap-2 text-xs font-semibold text-[#252525]">
                  <Sparkles className="w-3.5 h-3.5 text-[#C47C58]" />
                  <span>Preview in your room</span>
                </div>

                {/* Bottom Overlay Info Pill */}
                <div className="absolute bottom-5 left-5 right-5 bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-lg border border-white/60 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F7F5F0] flex items-center justify-center shrink-0 text-[#354B3A]">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs uppercase font-bold tracking-wider text-[#777777]">
                        Featured Room Set
                      </p>
                      <h4 className="font-serif text-base font-semibold text-[#252525]">
                        Komorebi Living Collection
                      </h4>
                    </div>
                  </div>
                  <Link
                    to="/room-studio"
                    className="shrink-0 px-3.5 py-2 rounded-lg bg-[#354B3A] text-white text-xs font-medium hover:bg-[#2B3D2F] transition-colors"
                  >
                    Preview in Room
                  </Link>
                </div>
              </div>

              {/* Decorative Subtle Accent Tag behind card */}
              <div className="hidden sm:block absolute -bottom-6 -left-6 bg-white rounded-2xl p-4 shadow-xl border border-[#E5E1D8] max-w-xs z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF1EC] text-[#C47C58] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#252525]">Direct Artisan Warranty</div>
                    <div className="text-[11px] text-[#777777]">Handcrafted by verified Saharanpur & Jodhpur guilds</div>
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
};
