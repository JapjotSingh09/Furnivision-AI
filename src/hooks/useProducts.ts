import { useState, useEffect } from 'react';
import type { Product, Category } from '../types';
import { productService } from '../services/productService';
import type { ProductFilters } from '../services/productService';

export const useProducts = (initialFilters: ProductFilters = {}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProductFilters>(initialFilters);

  const [refreshKey, setRefreshKey] = useState(0);
  const refetch = () => setRefreshKey((k) => k + 1);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [fetchedProducts, fetchedCategories] = await Promise.all([
          productService.getProducts(filters),
          productService.getCategories(),
        ]);
        if (active) {
          setProducts(fetchedProducts);
          setCategories(fetchedCategories);
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Failed to fetch furniture collections');
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    run();
    return () => {
      active = false;
    };
  }, [filters, refreshKey]);

  return {
    products,
    categories,
    isLoading,
    error,
    filters,
    setFilters,
    refetch,
  };
};
