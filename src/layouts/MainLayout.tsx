import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { useWishlist } from '../context/useWishlist';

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
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};
