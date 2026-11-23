import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Armchair, 
  MapPin, 
  Mail, 
  Phone, 
  ArrowRight, 
  ShieldCheck,
  Globe
} from 'lucide-react';

const currentYear = 2026;

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#252525] text-white pt-16 pb-12 border-t border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Newsletter / Value Banner */}
        <div className="rounded-3xl bg-[#354B3A] p-8 sm:p-10 mb-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8 border border-emerald-900/50 shadow-xl">
          <div className="max-w-xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#FAF1EC]/80 bg-white/10 px-3 py-1 rounded-full">
              Stay Inspired
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-medium text-white mt-3 mb-2">
              Get Curated Design Edits & Artisan Stories
            </h3>
            <p className="text-sm text-emerald-100/80">
              Receive bespoke interior guides, new collection launches, and direct-from-artisan previews.
            </p>
          </div>

          <form 
            onSubmit={(e) => { e.preventDefault(); alert('Thank you for subscribing to FurniVision AI curated updates!'); }}
            className="flex flex-col sm:flex-row gap-3 w-full lg:max-w-md"
          >
            <input
              type="email"
              required
              placeholder="Enter your email address"
              className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-emerald-200/60 text-sm focus:outline-none focus:border-white focus:bg-white/15"
            />
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-[#FAF1EC] text-[#252525] font-semibold text-sm hover:bg-white transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Subscribe</span>
              <ArrowRight className="w-4 h-4 text-[#C47C58]" />
            </button>
          </form>
        </div>

        {/* Main Footer Links Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-12 border-b border-neutral-800">
          
          {/* Brand Col */}
          <div className="lg:col-span-2 pr-0 lg:pr-8">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-4 group">
              <div className="w-10 h-10 rounded-xl bg-[#354B3A] border border-emerald-600/40 flex items-center justify-center text-white">
                <Armchair className="w-5 h-5" />
              </div>
              <span className="font-serif font-bold text-2xl tracking-tight text-white flex items-center gap-1.5">
                FurniVision <span className="text-[#C47C58] text-xs font-sans uppercase font-bold tracking-widest px-1.5 py-0.5 rounded-full bg-white/10">AI</span>
              </span>
            </Link>

            <p className="text-sm text-neutral-400 leading-relaxed mb-6 max-w-sm">
              Discover authentic handcrafted furniture directly from verified local manufacturers. Visualize each piece in your space with real-world scale and intelligent interior recommendations.
            </p>

            <div className="flex items-center gap-3 text-xs text-neutral-300 bg-neutral-900/80 p-3 rounded-xl border border-neutral-800 w-fit">
              <ShieldCheck className="w-4 h-4 text-[#C47C58] shrink-0" />
              <span>100% Verified Indian Artisans & Workshops</span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-serif text-base font-semibold text-white tracking-wide mb-4">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link to="/" className="hover:text-white transition-colors">Home</Link>
              </li>
              <li>
                <Link to="/explore" className="hover:text-white transition-colors">Explore Catalog</Link>
              </li>
              <li>
                <Link to="/room-studio" className="hover:text-white transition-colors flex items-center gap-1.5">
                  <span>Room Studio</span>
                  <span className="text-[10px] bg-[#354B3A] text-white px-1.5 py-0.2 rounded-full">3D</span>
                </Link>
              </li>
              <li>
                <Link to="/ai-assistant" className="hover:text-white transition-colors flex items-center gap-1.5">
                  <span>AI Assistant</span>
                  <span className="text-[10px] bg-[#C47C58] text-white px-1.5 py-0.2 rounded-full">AI</span>
                </Link>
              </li>
              <li>
                <Link to="/explore?sort=newest" className="hover:text-white transition-colors">Newest Arrivals</Link>
              </li>
            </ul>
          </div>

          {/* Explore Categories */}
          <div>
            <h4 className="font-serif text-base font-semibold text-white tracking-wide mb-4">
              Explore Categories
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link to="/explore?category=Sofas%20%26%20Couches" className="hover:text-white transition-colors">
                  Sofas & Couches
                </Link>
              </li>
              <li>
                <Link to="/explore?category=Beds%20%26%20Bedroom" className="hover:text-white transition-colors">
                  Beds & Bedroom
                </Link>
              </li>
              <li>
                <Link to="/explore?category=Dining%20Furniture" className="hover:text-white transition-colors">
                  Dining Furniture
                </Link>
              </li>
              <li>
                <Link to="/explore?category=Chairs%20%26%20Seating" className="hover:text-white transition-colors">
                  Chairs & Seating
                </Link>
              </li>
              <li>
                <Link to="/explore?category=Mattresses" className="hover:text-white transition-colors">
                  Mattresses & Sleep
                </Link>
              </li>
            </ul>
          </div>

          {/* For Manufacturers & Contact */}
          <div>
            <h4 className="font-serif text-base font-semibold text-white tracking-wide mb-4">
              For Manufacturers
            </h4>
            <ul className="space-y-2.5 text-sm text-neutral-400 mb-6">
              <li>
                <Link to="/seller" className="hover:text-white transition-colors text-[#C47C58] font-medium flex items-center gap-1">
                  <span>Partner with Us</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </li>
              <li>
                <Link to="/seller" className="hover:text-white transition-colors">Manufacturer Portal</Link>
              </li>
              <li>
                <Link to="/seller" className="hover:text-white transition-colors">Direct Workshop Sales</Link>
              </li>
            </ul>

            <h4 className="font-serif text-sm font-semibold text-white tracking-wide mb-3">
              Contact & Support
            </h4>
            <div className="space-y-2 text-xs text-neutral-400">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#C47C58]" />
                <span>support@furnivision.ai</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#C47C58]" />
                <span>+91 (080) 4567 8900</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#C47C58]" />
                <span>Indiranagar, Bengaluru, India</span>
              </div>
            </div>
          </div>

        </div>

        {/* Bottom Bar: Copyright & Social */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>
            © {currentYear} FurniVision AI Technologies Pvt Ltd. All rights reserved.
          </p>

          <div className="flex items-center gap-4">
            <span className="hover:text-neutral-300 cursor-pointer">Privacy Policy</span>
            <span>•</span>
            <span className="hover:text-neutral-300 cursor-pointer">Terms of Service</span>
            <span>•</span>
            <span className="hover:text-neutral-300 cursor-pointer">Artisan Code of Ethics</span>
          </div>

          {/* Social Icons with SVG / clean styling */}
          <div className="flex items-center gap-3">
            {/* Instagram */}
            <a 
              href="https://instagram.com" 
              target="_blank" 
              rel="noreferrer"
              aria-label="Instagram"
              className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-[#354B3A] transition-colors"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            </a>
            {/* LinkedIn */}
            <a 
              href="https://linkedin.com" 
              target="_blank" 
              rel="noreferrer"
              aria-label="LinkedIn"
              className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-[#354B3A] transition-colors"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
              </svg>
            </a>
            {/* Twitter / X */}
            <a 
              href="https://x.com" 
              target="_blank" 
              rel="noreferrer"
              aria-label="X"
              className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-[#354B3A] transition-colors"
            >
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </a>
            {/* Global / Website */}
            <a 
              href="https://furnivision.ai" 
              aria-label="FurniVision Global"
              className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-neutral-400 hover:text-white hover:bg-[#354B3A] transition-colors"
            >
              <Globe className="w-4 h-4" />
            </a>
          </div>
        </div>

      </div>
    </footer>
  );
};
