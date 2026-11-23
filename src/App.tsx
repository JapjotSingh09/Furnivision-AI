import React, { Component, lazy } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { WishlistProvider } from './context/WishlistProvider';
import { ProtectedRoute } from './components/ProtectedRoute';
import { MainLayout } from './layouts/MainLayout';
import { Home } from './pages/Home';

// Route-level code splitting: only the landing page ships in the main chunk;
// every other page is fetched on navigation. Named exports are adapted to the
// default export React.lazy requires.
const Explore = lazy(() => import('./pages/Explore').then((m) => ({ default: m.Explore })));
const ProductDetails = lazy(() => import('./pages/ProductDetails').then((m) => ({ default: m.ProductDetails })));
const RoomStudio = lazy(() => import('./pages/RoomStudio').then((m) => ({ default: m.RoomStudio })));
const AIAssistant = lazy(() => import('./pages/AIAssistant').then((m) => ({ default: m.AIAssistant })));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard').then((m) => ({ default: m.SellerDashboard })));
const Account = lazy(() => import('./pages/Account').then((m) => ({ default: m.default })));
const ResetPassword = lazy(() => import('./pages/ResetPassword').then((m) => ({ default: m.default })));
const Wishlist = lazy(() => import('./pages/Wishlist').then((m) => ({ default: m.Wishlist })));

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('FurniVision Runtime Error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center p-6 text-[#252525]">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#E5E1D8] shadow-lg text-center">
            <h2 className="font-serif text-2xl font-bold text-[#252525] mb-2">Something went wrong</h2>
            <p className="text-sm text-[#777777] mb-6">
              {this.state.error?.message || 'An unexpected error occurred while loading FurniVision AI.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <WishlistProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<MainLayout />}>
                <Route index element={<Home />} />
                <Route path="explore" element={<Explore />} />
                <Route path="product/:id" element={<ProductDetails />} />
                <Route path="room-studio" element={<RoomStudio />} />
                <Route path="ai-assistant" element={<AIAssistant />} />
                {/* Public workshop onboarding / registration page. */}
                <Route path="seller" element={<SellerDashboard />} />
                {/* Protected workshop console: own manufacturer record required.
                    Server-side RLS remains the authoritative authorisation layer. */}
                <Route
                  path="studio"
                  element={
                    <ProtectedRoute requireManufacturerRecord redirectTo="/seller">
                      <SellerDashboard />
                    </ProtectedRoute>
                  }
                />
                {/* Account settings: authenticated users only. */}
                <Route
                  path="account"
                  element={
                    <ProtectedRoute redirectTo="/">
                      <Account />
                    </ProtectedRoute>
                  }
                />
                {/* Wishlist: account-scoped, so it requires authentication. */}
                <Route
                  path="wishlist"
                  element={
                    <ProtectedRoute redirectTo="/">
                      <Wishlist />
                    </ProtectedRoute>
                  }
                />
                {/* Public password-recovery entry point (Supabase redirect target). */}
                <Route path="reset-password" element={<ResetPassword />} />
                {/* Fallback to Home */}
                <Route path="*" element={<Home />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </WishlistProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
