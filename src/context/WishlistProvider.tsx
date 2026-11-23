import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { ReactNode } from 'react';
import { WishlistContext } from './WishlistDefinition';
import { useAuth } from '../hooks/useAuth';
import { wishlistService } from '../services/wishlistService';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';

export const WishlistProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  // Which account the loaded IDs belong to. Comparing this to the current user
  // during render means one account's saved pieces never flash for another.
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const loadedUserIdRef = useRef<string | null>(null);
  // A heart clicked while signed out is remembered and saved after sign-in.
  const pendingProductRef = useRef<string | null>(null);

  const refreshWishlist = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const accountChanged = loadedUserIdRef.current !== (user?.id ?? null);

    const loadWishlist = async () => {
      if (!user?.id) {
        loadedUserIdRef.current = null;
        if (active) {
          setWishlistIds([]);
          setLoadedUserId(null);
          setWishlistError(null);
          setWishlistLoading(false);
        }
        return;
      }

      // Reset when switching accounts, but keep items visible on a refresh.
      if (accountChanged) {
        loadedUserIdRef.current = user.id;
        setWishlistIds([]);
        setLoadedUserId(user.id);
      }
      setWishlistError(null);
      setWishlistLoading(true);

      try {
        const remoteIds = await wishlistService.getWishlistProductIds(user.id);
        if (!active) return;

        const pending = pendingProductRef.current;
        if (pending && !remoteIds.includes(pending)) {
          const { error } = await wishlistService.addToWishlist(user.id, pending);
          if (error) {
            setWishlistError(error);
          } else {
            remoteIds.unshift(pending);
          }
        }
        pendingProductRef.current = null;

        if (active) setWishlistIds(remoteIds);
      } catch (err) {
        if (active) {
          setWishlistError(
            err instanceof Error ? err.message : 'Unable to load your wishlist.'
          );
        }
      } finally {
        if (active) setWishlistLoading(false);
      }
    };

    loadWishlist();
    return () => {
      active = false;
    };
  }, [user?.id, refreshKey]);

  const accountIds = user?.id && loadedUserId === user.id ? wishlistIds : [];
  const accountError = user?.id && loadedUserId === user.id ? wishlistError : null;

  const toggleWishlist = async (id: string) => {
    // Wishlist ownership is account-based, so guests are asked to sign in
    // instead of being given a local-only list that would not persist.
    if (!user?.id) {
      pendingProductRef.current = id;
      window.dispatchEvent(
        new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'wishlist' } })
      );
      return;
    }

    const wasWishlisted = accountIds.includes(id);
    setWishlistError(null);
    setWishlistIds((previous) =>
      wasWishlisted ? previous.filter((item) => item !== id) : [...previous, id]
    );

    const { error } = await wishlistService.toggleWishlist(user.id, id, wasWishlisted);
    if (error) {
      // Revert the optimistic change so the heart always matches the database.
      setWishlistIds((previous) => {
        if (wasWishlisted) {
          return previous.includes(id) ? previous : [...previous, id];
        }
        return previous.filter((item) => item !== id);
      });
      setWishlistError(error);
    }
  };

  const isWishlisted = (id: string) => accountIds.includes(id);

  return (
    <WishlistContext.Provider
      value={{
        wishlistIds: accountIds,
        toggleWishlist,
        isWishlisted,
        wishlistCount: accountIds.length,
        wishlistLoading,
        wishlistError: accountError,
        refreshWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
};
