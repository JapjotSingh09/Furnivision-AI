import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  Armchair, 
  Search, 
  Heart, 
  Menu, 
  X, 
  Sparkles, 
  User as UserIcon, 
  ArrowRight,
  LogOut,
  Building2,
  Loader2,
  AlertCircle,
  Mail
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';
import { productService } from '../services/productService';
import type { UserRole } from '../types/database';

interface NavbarProps {
  wishlistCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({ wishlistCount = 0 }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // Suggestions come from the live catalogue, never from hardcoded demo phrases.
  const [searchSuggestions, setSearchSuggestions] = useState<string[]>([]);

  useEffect(() => {
    if (!searchOpen) return;
    let active = true;
    productService
      .getCategories()
      .then((cats) => {
        if (active) setSearchSuggestions(cats.slice(0, 5).map((cat) => cat.name));
      })
      .catch((err) => console.error('Could not load search suggestions:', err));
    return () => {
      active = false;
    };
  }, [searchOpen]);

  // Auth state
  const { user, profile, role, manufacturer, isAuthenticated, login, signup, logout, sessionNotice, clearSessionNotice } = useAuth();
  const hasWorkshop = role === 'manufacturer' || Boolean(manufacturer);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('customer');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('');
  const [specialization, setSpecialization] = useState('Solid Wood & Heirloom Furniture');
  
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // A guarded route can request sign-in without owning the modal state.
  useEffect(() => {
    const openAuth = () => {
      setAuthMode('login');
      setAuthSuccess(null);
      setAuthModalOpen(true);
    };
    window.addEventListener(AUTH_REQUIRED_EVENT, openAuth);
    return () => window.removeEventListener(AUTH_REQUIRED_EVENT, openAuth);
  }, []);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Explore', path: '/explore' },
    { name: 'Room Studio', path: '/room-studio', badge: 'AR' },
    { name: 'AI Assistant', path: '/ai-assistant', badge: 'New' },
    { name: 'For Manufacturers', path: '/seller' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/explore?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
      setSearchQuery('');
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthSuccess(null);

    try {
      if (authMode === 'login') {
        const { error } = await login(email, password);
        if (error) {
          setAuthError(error);
        } else {
          setAuthModalOpen(false);
          resetForm();
        }
      } else {
        const { error, needsEmailConfirmation } = await signup({
          email,
          password,
          fullName: fullName.trim() || email.split('@')[0],
          role: selectedRole,
          phone: phone.trim() || undefined,
          manufacturerDetails:
            selectedRole === 'manufacturer'
              ? {
                  businessName: businessName.trim() || 'Artisan Workshop',
                  city: city.trim() || 'Saharanpur',
                  specialization,
                }
              : undefined,
        });

        if (error) {
          setAuthError(error);
        } else if (needsEmailConfirmation) {
          // No session exists yet: keep the modal open with a clear next step.
          setAuthSuccess(
            'Check your email to confirm your account. Once confirmed, sign in to continue.'
          );
        } else {
          setAuthModalOpen(false);
          resetForm();
        }
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setFullName('');
    setPhone('');
    setBusinessName('');
    setCity('');
    setAuthError(null);
    setAuthSuccess(null);
  };

  return (
    <>
      {sessionNotice && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-center text-xs flex items-center justify-center gap-3">
          <span>{sessionNotice}</span>
          <button
            type="button"
            onClick={() => {
              clearSessionNotice();
              setAuthMode('login');
              setAuthModalOpen(true);
            }}
            className="font-semibold underline underline-offset-2 cursor-pointer"
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={clearSessionNotice}
            aria-label="Dismiss session notice"
            className="font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
      <header 
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          isScrolled 
            ? 'bg-[#F7F5F0]/90 backdrop-blur-md shadow-xs py-3 border-b border-[#E5E1D8]/60' 
            : 'bg-[#F7F5F0] py-5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            {/* Left: Brand Logo */}
            <Link 
              to="/" 
              className="flex items-center gap-2.5 group focus:outline-none"
              aria-label="FurniVision AI Home"
            >
              <div className="w-10 h-10 rounded-xl bg-[#354B3A] flex items-center justify-center text-white shadow-xs transition-transform duration-300 group-hover:scale-105">
                <Armchair className="w-5 h-5 text-[#FAF9F6]" />
              </div>
              <div className="flex flex-col">
                <span className="font-serif font-bold text-xl tracking-tight text-[#252525] leading-tight flex items-center gap-1.5">
                  FurniVision <span className="text-[#C47C58] text-xs font-sans uppercase font-bold tracking-widest px-1.5 py-0.5 rounded-full bg-[#FAF1EC] border border-[#C47C58]/20">AI</span>
                </span>
                <span className="text-[10px] uppercase font-sans tracking-widest text-[#777777] font-medium">
                  Discovery & Studio
                </span>
              </div>
            </Link>

            {/* Center: Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1 lg:gap-2">
              {navLinks.map((link) => {
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    className={`relative px-3.5 py-2 text-sm font-medium rounded-lg transition-colors duration-200 flex items-center gap-1.5 ${
                      isActive
                        ? 'text-[#354B3A] font-semibold bg-[#354B3A]/8'
                        : 'text-[#252525]/85 hover:text-[#354B3A] hover:bg-[#252525]/5'
                    }`}
                  >
                    {link.name}
                    {link.badge && (
                      <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full ${
                        link.badge === 'New'
                          ? 'bg-[#354B3A] text-white'
                          : 'bg-[#C47C58]/15 text-[#C47C58]'
                      }`}>
                        {link.badge}
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute bottom-0 left-3.5 right-3.5 h-0.5 bg-[#354B3A] rounded-full" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Actions */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Search Button */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search furniture"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#252525] hover:text-[#354B3A] hover:bg-[#252525]/5 transition-colors duration-200 cursor-pointer"
              >
                <Search className="w-5 h-5" />
              </button>

              {/* Wishlist Button */}
              <Link
                to="/wishlist"
                aria-label={`Wishlist (${wishlistCount} items)`}
                className="w-10 h-10 rounded-full flex items-center justify-center text-[#252525] hover:text-[#C47C58] hover:bg-[#FAF1EC] transition-colors duration-200 relative cursor-pointer"
              >
                <Heart className="w-5 h-5" />
                {wishlistCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#C47C58] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#F7F5F0]">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* User Account / Auth Actions */}
              {isAuthenticated ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E5E1D8] shadow-2xs hover:border-[#354B3A] transition-all cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-full bg-[#354B3A] text-white text-xs font-bold flex items-center justify-center">
                      {(profile?.full_name || user?.email || 'U')[0].toUpperCase()}
                    </div>
                    <span className="text-xs font-semibold text-[#252525] hidden sm:inline max-w-[100px] truncate">
                      {profile?.full_name || user?.email?.split('@')[0]}
                    </span>
                    {hasWorkshop && (
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-[#FAF1EC] text-[#C47C58] border border-[#C47C58]/20">
                        Maker
                      </span>
                    )}
                  </button>

                  {/* Dropdown Menu */}
                  {userDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-[#E5E1D8] p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                      <div className="px-3 py-2 border-b border-[#E5E1D8] mb-1">
                        <p className="text-xs font-bold text-[#252525] truncate">
                          {profile?.full_name || 'User'}
                        </p>
                        <p className="text-[11px] text-[#777777] truncate">{user?.email}</p>
                      </div>

                      {hasWorkshop ? (
                        <Link
                          to="/studio"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#252525] rounded-xl hover:bg-[#F7F5F0] hover:text-[#354B3A]"
                        >
                          <Building2 className="w-4 h-4 text-[#C47C58]" />
                          <span>Manufacturer Studio</span>
                        </Link>
                      ) : (
                        <Link
                          to="/wishlist"
                          onClick={() => setUserDropdownOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#252525] rounded-xl hover:bg-[#F7F5F0] hover:text-[#354B3A]"
                        >
                          <Heart className="w-4 h-4 text-[#C47C58]" />
                          <span>My Saved Pieces</span>
                        </Link>
                      )}

                      <Link
                        to="/account"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#252525] rounded-xl hover:bg-[#F7F5F0] hover:text-[#354B3A]"
                      >
                        <UserIcon className="w-4 h-4 text-[#C47C58]" />
                        <span>Account Settings</span>
                      </Link>

                      <button
                        type="button"
                        onClick={async () => {
                          setUserDropdownOpen(false);
                          await logout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-600 rounded-xl hover:bg-red-50 transition-colors mt-1"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthSuccess(null);
                    setAuthModalOpen(true);
                  }}
                  className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full bg-[#354B3A] text-white hover:bg-[#2B3D2F] transition-all duration-200 shadow-xs hover:shadow cursor-pointer"
                >
                  <UserIcon className="w-4 h-4" />
                  <span>Login / Sign Up</span>
                </button>
              )}

              {/* Mobile Menu Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label="Toggle navigation menu"
                className="md:hidden w-10 h-10 rounded-lg flex items-center justify-center text-[#252525] hover:bg-[#252525]/5 transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#F7F5F0] border-b border-[#E5E1D8] px-4 pt-3 pb-6 shadow-md transition-all">
            <div className="flex flex-col gap-1.5">
              {navLinks.map((link) => {
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`px-4 py-3 rounded-xl text-base font-medium flex items-center justify-between ${
                      isActive
                        ? 'bg-[#354B3A] text-white'
                        : 'text-[#252525] hover:bg-[#252525]/5'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {link.name}
                      {link.badge && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          isActive 
                            ? 'bg-white/20 text-white' 
                            : 'bg-[#C47C58]/15 text-[#C47C58]'
                        }`}>
                          {link.badge}
                        </span>
                      )}
                    </span>
                    <ArrowRight className="w-4 h-4 opacity-60" />
                  </Link>
                );
              })}

              <div className="pt-4 mt-2 border-t border-[#E5E1D8]">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={async () => {
                      setMobileMenuOpen(false);
                      await logout();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-red-600 text-white font-medium text-sm"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out ({profile?.full_name || user?.email})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setAuthMode('login');
                      setAuthSuccess(null);
                      setAuthModalOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#354B3A] text-white font-medium"
                  >
                    <UserIcon className="w-4 h-4" />
                    <span>Login / Sign Up</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Search Modal */}
      {searchOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/40 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div 
            className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl p-6 border border-[#E5E1D8] animate-in fade-in duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E1D8]">
              <div className="flex items-center gap-2 text-[#354B3A]">
                <Search className="w-5 h-5" />
                <span className="font-serif font-semibold text-lg text-[#252525]">Search Furniture Collections</span>
              </div>
              <button 
                onClick={() => setSearchOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#777777] hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-4">
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search curved sofas, solid wood dining, accent chairs..."
                  autoFocus
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-[#F7F5F0] border border-[#E5E1D8] text-[#252525] placeholder-[#777777] focus:outline-none focus:border-[#354B3A] focus:ring-1 focus:ring-[#354B3A]"
                />
                <Search className="w-5 h-5 absolute left-4 top-4 text-[#777777]" />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#777777]">Explore collections:</span>
                {searchSuggestions.length > 0 ? (
                  searchSuggestions.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchQuery(tag);
                        navigate(`/explore?search=${encodeURIComponent(tag)}`);
                        setSearchOpen(false);
                      }}
                      className="text-xs px-2.5 py-1 rounded-full bg-[#F7F5F0] text-[#252525] hover:bg-[#354B3A] hover:text-white transition-colors cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-[#999999]">
                    Search by product, material, workshop or city
                  </span>
                )}
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="px-4 py-2 text-sm text-[#777777] hover:text-[#252525] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-[#354B3A] text-white text-sm font-medium hover:bg-[#2B3D2F] transition-colors cursor-pointer"
                >
                  Search
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supabase Authentication Modal (Login / Sign Up) */}
      {authModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setAuthModalOpen(false)}
        >
          <div 
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-[#E5E1D8] relative animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-[#777777] hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-2xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center mx-auto mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-2xl font-bold text-[#252525]">
                {authMode === 'login' ? 'Welcome Back' : 'Join FurniVision AI'}
              </h3>
              <p className="text-xs text-[#777777] mt-1">
                {authMode === 'login' 
                  ? 'Access your saved room visualizations & artisan orders' 
                  : 'Discover verified furniture makers or showcase your workshop'}
              </p>
            </div>

            {/* Error Message Alert */}
            {authError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {/* Email confirmation success state */}
            {authSuccess && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                <Mail className="w-4 h-4 shrink-0" />
                <span>{authSuccess}</span>
              </div>
            )}

            {/* Role Switcher in Signup Mode */}
            {authMode === 'signup' && (
              <div className="mb-5 p-1 bg-[#F7F5F0] rounded-xl flex items-center gap-1 border border-[#E5E1D8]">
                <button
                  type="button"
                  onClick={() => setSelectedRole('customer')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedRole === 'customer'
                      ? 'bg-white text-[#354B3A] shadow-xs'
                      : 'text-[#777777] hover:text-[#252525]'
                  }`}
                >
                  I'm a Customer
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('manufacturer')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedRole === 'manufacturer'
                      ? 'bg-[#354B3A] text-white shadow-xs'
                      : 'text-[#777777] hover:text-[#252525]'
                  }`}
                >
                  I'm a Manufacturer
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                    Full Name
                  </label>
                  <input 
                    type="text" 
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Vikramaditya Sharma" 
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]" 
                  />
                </div>
              )}

              {/* Manufacturer-specific signup fields */}
              {authMode === 'signup' && selectedRole === 'manufacturer' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        Workshop / Brand
                      </label>
                      <input 
                        type="text" 
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Heritage Teak Works" 
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]" 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                        City
                      </label>
                      <input 
                        type="text" 
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Saharanpur" 
                        className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]" 
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                      Craft Specialization
                    </label>
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    >
                      <option>Solid Wood & Heirloom Furniture</option>
                      <option>Scandinavian & Modern Living</option>
                      <option>Custom Upholstery & Velvets</option>
                      <option>Orthopedic Mattresses</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                  Email Address
                </label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com" 
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]" 
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1">
                  Password
                </label>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" 
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]" 
                />
              </div>

              {authMode === 'login' && (
                <div className="text-right -mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      setAuthError(null);
                      navigate('/reset-password');
                    }}
                    className="text-[11px] font-semibold text-[#354B3A] hover:underline cursor-pointer"
                  >
                    Forgot your password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-[#354B3A] text-white font-medium text-xs hover:bg-[#2B3D2F] transition-colors shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>{authMode === 'login' ? 'Sign In with Supabase' : 'Create Verified Account'}</span>
                )}
              </button>

              <div className="text-center text-xs text-[#777777] pt-2">
                {authMode === 'login' ? (
                  <>
                    Don't have an account yet?{' '}
                    <button 
                      type="button" 
                      onClick={() => {
                        setAuthMode('signup');
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[#354B3A] font-semibold hover:underline cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button 
                      type="button" 
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError(null);
                        setAuthSuccess(null);
                      }}
                      className="text-[#354B3A] font-semibold hover:underline cursor-pointer"
                    >
                      Log In
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
