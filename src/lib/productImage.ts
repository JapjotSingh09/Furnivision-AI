/**
 * Known-dead seeded media URLs are corrected here at the mapping boundary so
 * the UI never requests them, without modifying the live database.
 *
 * Replacement: a verified Unsplash photograph of a wooden storage cabinet,
 * downloaded into /public/images so it cannot disappear with a remote 404.
 * Unsplash License permits this use; no attribution is required.
 * It is a like-for-like stock replacement, not a claim about the real product.
 */
const IMAGE_REPLACEMENTS: Readonly<Record<string, string>> = {
  'https://images.unsplash.com/photo-1595428774632-47517c5b6b1f?auto=format&fit=crop&w=900&q=80':
    '/images/wardrobe-fallback.jpg',
};

/** Returns a reachable image URL for a stored product image, unchanged by default. */
export function resolveProductImage(url: string | null | undefined): string | null {
  if (!url) return null;
  return IMAGE_REPLACEMENTS[url] ?? url;
}

/**
 * Neutral placeholder shown when a workshop's image URL fails to load.
 * It intentionally contains no furniture photograph so a broken URL is never
 * confused with a real product image.
 */
export const PRODUCT_IMAGE_PLACEHOLDER = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <rect width="800" height="800" fill="#F1EDE5"/>
    <g fill="none" stroke="#B9B0A1" stroke-width="14" stroke-linecap="round" stroke-linejoin="round">
      <path d="M230 470h340v90H230z"/>
      <path d="M250 470V330h300v140"/>
      <path d="M250 390h300"/>
      <path d="M280 560v50M520 560v50"/>
    </g>
    <text x="400" y="670" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="#8A8172">Image unavailable</text>
  </svg>`
)}`;

/**
 * Assigns the placeholder after a failed image load. The data attribute prevents
 * an endless error loop if the placeholder itself is ever unavailable.
 */
export function applyImageFallback(image: HTMLImageElement | null): void {
  if (!image || image.dataset.fallbackApplied === 'true') return;
  image.dataset.fallbackApplied = 'true';
  image.src = PRODUCT_IMAGE_PLACEHOLDER;
}

