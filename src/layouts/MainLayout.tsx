import React, { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { useWishlist } from '../context/useWishlist';

/** Keeps the navbar/footer visible while a lazily-loaded route chunk loads. */
const OutletFallback: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center" role="status" aria-label="Loading page">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 rounded-full border-2 border-[#E5E1D8] border-t-[#354B3A] animate-spin" />
      <p className="text-xs text-[#777777]">Loading…</p>
    </div>
  </div>
);

export const MainLayout: React.FC = () => {
  const { wishlistCount } = useWishlist();
  const { pathname } = useLocation();

  // Scroll to top on route change without using data router-only ScrollRestoration
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F5F0] text-[#252525]">
      <Navbar wishlistCount={wishlistCount} />
      <main className="flex-1">
        <Suspense fallback={<OutletFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
};
