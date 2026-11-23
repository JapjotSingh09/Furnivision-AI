import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link, Navigate } from 'react-router-dom';
import { Search, Filter, SlidersHorizontal, ArrowLeft, X, RotateCcw } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { DataError } from '../components/DataStates';
import { useWishlist } from '../context/useWishlist';
import { productService } from '../services/productService';
import {
  countActiveMarketplaceFilters,
  filterMarketplaceProducts,
  getAvailabilityLabel,
  getMarketplaceOptions,
  parseMarketplaceUrlFilters,
} from '../lib/marketplace';
import type { MarketplaceFilters } from '../lib/marketplace';
import type { Product } from '../types';

export const Explore: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const filters: MarketplaceFilters = useMemo(
    () => parseMarketplaceUrlFilters(searchParams),
    [searchParams]
  );

  // The URL is the single source of truth for search and filters, so Navbar
  // searches and browser back/forward stay in sync with this page.
  const searchValue = filters.search || '';

  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      setLoading(true);
      setError(null);
      try {
        const prods = await productService.getProducts();
        if (isMounted) setCatalog(prods);
      } catch (err) {
        console.error('Error fetching catalog in Explore:', err);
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
  }, [reloadKey]);

  const options = useMemo(() => getMarketplaceOptions(catalog), [catalog]);
  const filteredProducts = useMemo(
    () => filterMarketplaceProducts(catalog, filters),
    [catalog, filters]
  );
  const activeFilterCount = countActiveMarketplaceFilters(filters);

  const updateParams = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([key, value]) => {
      if (value === undefined || value === '' || value === 'all' || value === 'relevant') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });
    setSearchParams(next, { replace: true });
  };

  const handleSearchChange = (value: string) => {
    updateParams({ search: value });
  };

  const handleClearAll = () => {
    setFiltersOpen(false);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const priceInvalid =
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice;

  const appliedFilters: Array<{ key: string; label: string; clear: () => void }> = [];
  if (filters.search?.trim()) {
    appliedFilters.push({
      key: 'search',
      label: `Search: "${filters.search}"`,
      clear: () => handleSearchChange(''),
    });
  }
  if (filters.category || filters.categoryId) {
    appliedFilters.push({
      key: 'category',
      label: `Category: ${filters.category || 'selected collection'}`,
      clear: () => updateParams({ category: '', categoryId: '' }),
    });
  }
  if (filters.manufacturer || filters.manufacturerId) {
    appliedFilters.push({
      key: 'manufacturer',
      label: `Workshop: ${filters.manufacturer || 'selected maker'}`,
      clear: () => updateParams({ manufacturer: '', manufacturerId: '' }),
    });
  }
  if (filters.city) {
    appliedFilters.push({
      key: 'city',
      label: `Hub: ${filters.city}`,
      clear: () => updateParams({ city: '' }),
    });
  }
  if (filters.material) {
    appliedFilters.push({
      key: 'material',
      label: `Material: ${filters.material}`,
      clear: () => updateParams({ material: '' }),
    });
  }
  if (filters.availability && filters.availability !== 'all') {
    appliedFilters.push({
      key: 'availability',
      label: `Availability: ${getAvailabilityLabel(filters.availability)}`,
      clear: () => updateParams({ availability: '' }),
    });
  }
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const label =
      filters.minPrice !== undefined && filters.maxPrice !== undefined
        ? `Price: ₹${filters.minPrice.toLocaleString('en-IN')} – ₹${filters.maxPrice.toLocaleString('en-IN')}`
        : filters.minPrice !== undefined
          ? `Price: from ₹${filters.minPrice.toLocaleString('en-IN')}`
          : `Price: up to ₹${filters.maxPrice!.toLocaleString('en-IN')}`;
    appliedFilters.push({
      key: 'price',
      label,
      clear: () => updateParams({ minPrice: '', maxPrice: '' }),
    });
  }

  // Legacy wishlist-tab links now point at the dedicated, protected page.
  if (searchParams.get('tab') === 'wishlist') {
    return <Navigate to="/wishlist" replace />;
  }

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb & Header */}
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
              <span className="text-xs font-bold uppercase tracking-widest text-[#C47C58] mb-1 block">
                Curated Catalog
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
                Explore Collections
              </h1>
              <p className="text-sm text-[#777777] mt-1" aria-live="polite">
                Showing {filteredProducts.length} of {catalog.length} authentic pieces
                {filters.search?.trim() ? ` for "${filters.search.trim()}"` : ' from Indian workshops'}
              </p>
            </div>

            {/* Search Input */}
            <div className="w-full md:w-96 relative">
              <label htmlFor="explore-search" className="sr-only">
                Search furniture
              </label>
              <input
                id="explore-search"
                type="search"
                value={searchValue}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by name, material, category, city or workshop..."
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A] focus:ring-1 focus:ring-[#354B3A] [&::-webkit-search-cancel-button]:hidden"
              />
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-3.5 pointer-events-none" />
              {searchValue && (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-2.5 w-6 h-6 rounded-full flex items-center justify-center text-[#777777] hover:bg-[#F7F5F0] hover:text-[#252525] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filters and sorting */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E5E1D8] shadow-xs mb-6">
          {/* Category tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            <button
              type="button"
              onClick={() => updateParams({ category: '', categoryId: '' })}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                !filters.category && !filters.categoryId
                  ? 'bg-[#354B3A] text-white'
                  : 'bg-[#F7F5F0] text-[#252525] hover:bg-[#E5E1D8]'
              }`}
            >
              All Furniture
            </button>
            {options.categories.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => updateParams({ category: cat.value, categoryId: '' })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  (filters.category || '').toLowerCase() === cat.value.toLowerCase()
                    ? 'bg-[#354B3A] text-white'
                    : 'bg-[#F7F5F0] text-[#252525] hover:bg-[#E5E1D8]'
                }`}
              >
                {cat.label}
                <span className="ml-1.5 text-[10px] opacity-70">{cat.count}</span>
              </button>
            ))}
          </div>

          <div className="pt-3 mt-3 border-t border-[#E5E1D8]/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs font-semibold text-[#252525] cursor-pointer"
              >
                <Filter className="w-3.5 h-3.5 text-[#354B3A]" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#354B3A] text-white text-[10px] flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C47C58] hover:text-[#B26D4A] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear all
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs ml-auto">
              <div className="flex items-center gap-1 text-[#777777]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#354B3A]" />
                <label htmlFor="explore-sort">Sort by:</label>
              </div>
              <select
                id="explore-sort"
                value={filters.sortBy || 'relevant'}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="px-3 py-1.5 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs font-medium text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                <option value="relevant">Relevant / Default</option>
                <option value="price-low">Price: Low to High</option>
                <option value="price-high">Price: High to Low</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>

          {/* Advanced filter panel */}
          <div
            className={`${filtersOpen ? 'grid' : 'hidden'} lg:grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 pt-4 mt-4 border-t border-[#E5E1D8]/60`}
          >
            <div>
              <label
                htmlFor="filter-manufacturer"
                className="block text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-1.5"
              >
                Manufacturer
              </label>
              <select
                id="filter-manufacturer"
                value={filters.manufacturer || ''}
                onChange={(e) =>
                  updateParams({ manufacturer: e.target.value, manufacturerId: '' })
                }
                className="w-full px-3 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                <option value="">Any workshop</option>
                {options.manufacturers.map((manufacturer) => (
                  <option key={manufacturer.value} value={manufacturer.value}>
                    {manufacturer.label} ({manufacturer.count})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-material"
                className="block text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-1.5"
              >
                Material
              </label>
              <select
                id="filter-material"
                value={filters.material || ''}
                onChange={(e) => updateParams({ material: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                <option value="">Any material</option>
                {options.materials.map((material) => (
                  <option key={material} value={material}>
                    {material}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-availability"
                className="block text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-1.5"
              >
                Availability
              </label>
              <select
                id="filter-availability"
                value={filters.availability || 'all'}
                onChange={(e) => updateParams({ availability: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                {options.availability.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} ({option.count})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-city"
                className="block text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-1.5"
              >
                Artisan hub
              </label>
              <select
                id="filter-city"
                value={filters.city || ''}
                onChange={(e) => updateParams({ city: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                <option value="">Any city</option>
                {options.cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                Price range (₹)
              </span>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="filter-min-price">
                  Minimum price
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  value={filters.minPrice ?? ''}
                  onChange={(e) => updateParams({ minPrice: e.target.value })}
                  placeholder={options.priceRange ? String(options.priceRange.min) : 'Min'}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
                />
                <span className="text-[#777777] text-xs">to</span>
                <label className="sr-only" htmlFor="filter-max-price">
                  Maximum price
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  value={filters.maxPrice ?? ''}
                  onChange={(e) => updateParams({ maxPrice: e.target.value })}
                  placeholder={options.priceRange ? String(options.priceRange.max) : 'Max'}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F7F5F0] border border-[#E5E1D8] text-xs text-[#252525] focus:outline-none focus:border-[#354B3A]"
                />
              </div>
              {options.priceRange && (
                <p className="text-[10px] text-[#999999] mt-1">
                  Available ₹{options.priceRange.min.toLocaleString('en-IN')} – ₹
                  {options.priceRange.max.toLocaleString('en-IN')}
                </p>
              )}
              {priceInvalid && (
                <p className="text-[10px] text-red-600 mt-1" role="alert">
                  Minimum price is higher than maximum.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Applied filters */}
        {appliedFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6" aria-label="Applied filters">
            {appliedFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={filter.clear}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#354B3A]/8 border border-[#354B3A]/15 text-[11px] font-medium text-[#354B3A] hover:bg-[#354B3A]/12 cursor-pointer"
              >
                <span>{filter.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}

        {/* Product grid / loading / error / empty */}
        {error ? (
          <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} className="my-12" />
        ) : loading ? (
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8"
            aria-busy="true"
            aria-label="Loading furniture catalog"
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="rounded-2xl bg-white border border-[#E5E1D8]/80 overflow-hidden animate-pulse"
              >
                <div className="aspect-square bg-[#ECE8E0]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-2/3 bg-[#ECE8E0] rounded" />
                  <div className="h-4 w-5/6 bg-[#ECE8E0] rounded" />
                  <div className="h-3 w-1/3 bg-[#ECE8E0] rounded" />
                  <div className="h-8 w-full bg-[#F7F5F0] rounded-xl" />
                </div>
              </div>
            ))}
            <span className="sr-only">Loading furniture catalog…</span>
          </div>
        ) : filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={isWishlisted(product.id)}
                onToggleWishlist={toggleWishlist}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-10 sm:p-12 text-center border border-[#E5E1D8] max-w-lg mx-auto my-12">
            <div className="w-16 h-16 rounded-2xl bg-[#FAF1EC] text-[#C47C58] flex items-center justify-center mx-auto mb-4">
              <Filter className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#252525] mb-2">
              {catalog.length === 0 ? 'No pieces published yet' : 'No matching pieces found'}
            </h3>
            <p className="text-sm text-[#777777] mb-6">
              {catalog.length === 0
                ? 'Check back soon for new handcrafted arrivals.'
                : `We couldn't find furniture matching "${filters.search || 'the current filters'}". Try a different search or clear the filters.`}
            </p>
            {catalog.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                {filters.search && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    className="px-6 py-2.5 rounded-xl border border-[#354B3A]/40 text-[#354B3A] text-xs font-semibold hover:bg-[#354B3A]/5 transition-colors cursor-pointer"
                  >
                    Clear Search
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
