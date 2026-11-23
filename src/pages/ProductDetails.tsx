import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Star, 
  MapPin, 
  Heart, 
  Eye, 
  Check, 
  Building2, 
  Share2,
  Send,
  Loader2,
  X,
  MessageSquare
} from 'lucide-react';
import { DataError, DataLoading } from '../components/DataStates';
import { useWishlist } from '../context/useWishlist';
import { useAuth } from '../hooks/useAuth';
import { productService } from '../services/productService';
import { enquiryService } from '../services/enquiryService';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../lib/productImage';
import { getAvailabilityLabel } from '../lib/marketplace';
import type { Product } from '../types';

export const ProductDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { user, profile } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [imageFailed, setImageFailed] = useState(false);

  // Enquiry state
  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquirySuccess, setEnquirySuccess] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadProduct = async () => {
      if (!id) {
        if (isMounted) setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      setProduct(null);
      try {
        const item = await productService.getProductById(id);
        if (isMounted && item) {
          setProduct(item);
          setSelectedImage(item.image);
          setImageFailed(false);
        }
      } catch (err) {
        console.error('Failed to load product details:', err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to load this furniture piece.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [id, reloadKey]);

  if (loading) {
    return (
      <div className="py-24 bg-[#F7F5F0] min-h-screen">
        <DataLoading label="Loading this handcrafted piece…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-10 bg-[#F7F5F0] min-h-screen">
        <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} className="my-12" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="py-10 bg-[#F7F5F0] min-h-screen flex items-center justify-center">
        <div className="bg-white rounded-3xl p-12 text-center border border-[#E5E1D8] max-w-lg mx-auto">
          <h2 className="font-serif text-2xl font-bold text-[#252525] mb-2">Piece not found</h2>
          <p className="text-sm text-[#777777] mb-6">
            This furniture piece may have been removed or is no longer available.
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Catalog
          </Link>
        </div>
      </div>
    );
  }

  const allImages = [product.image, ...(product.secondaryImages || [])];
  const wishlisted = isWishlisted(product.id);
  const availability = getAvailabilityLabel(product.stock_status || (product.inStock ? 'in_stock' : 'out_of_stock'));

  // Guests are sent to the shared sign-in modal; RLS requires auth.uid().
  const handleOpenEnquiry = () => {
    if (!user?.id) {
      window.dispatchEvent(
        new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'enquiry' } })
      );
      return;
    }
    setEnquiryError(null);
    setEnquiryModalOpen(true);
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryMessage.trim()) return;

    // RLS requires auth.uid() = customer_id, so a real signed-in user is required.
    if (!user?.id) {
      setEnquiryModalOpen(false);
      window.dispatchEvent(
        new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'enquiry' } })
      );
      return;
    }
    if (!product.manufacturer_id) {
      setEnquiryError('This piece is not linked to a workshop yet. Please try again later.');
      return;
    }

    setEnquirySubmitting(true);
    setEnquiryError(null);
    try {
      const { error: submitError } = await enquiryService.createEnquiry({
        customer_id: user.id,
        manufacturer_id: product.manufacturer_id,
        product_id: product.id,
        message: enquiryMessage.trim(),
      });
      if (submitError) throw new Error(submitError);

      setEnquirySuccess(true);
      setTimeout(() => {
        setEnquiryModalOpen(false);
        setEnquirySuccess(false);
        setEnquiryMessage('');
      }, 2000);
    } catch (err) {
      console.error('Enquiry submission error:', err);
      setEnquiryError(
        err instanceof Error ? err.message : 'We could not send your enquiry. Please try again.'
      );
    } finally {
      setEnquirySubmitting(false);
    }
  };

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Catalog</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                alert('Product link copied to clipboard!');
              }}
              className="p-2 rounded-lg bg-white border border-[#E5E1D8] text-[#777777] hover:text-[#354B3A] transition-colors cursor-pointer"
              title="Share piece"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                wishlisted
                  ? 'bg-[#FAF1EC] border-[#C47C58] text-[#C47C58]'
                  : 'bg-white border-[#E5E1D8] text-[#777777] hover:text-[#C47C58]'
              }`}
              title="Wishlist piece"
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-[#C47C58]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Main Grid: Gallery & Purchase Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 bg-white rounded-3xl p-6 sm:p-10 border border-[#E5E1D8] shadow-sm mb-12">
          
          {/* Left Column: Image Gallery (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#FAF9F6] border border-[#E5E1D8]">
              <img
                src={imageFailed || !selectedImage ? PRODUCT_IMAGE_PLACEHOLDER : selectedImage}
                alt={product.name}
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover transition-all duration-300"
              />
              <div className="absolute top-4 left-4 bg-[#354B3A] text-white text-xs font-semibold px-3 py-1 rounded-full">
                {product.category}
              </div>
            </div>

            {/* Thumbnail Row */}
            {allImages.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-2">
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedImage(img);
                      setImageFailed(false);
                    }}
                    className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      selectedImage === img
                        ? 'border-[#354B3A] ring-2 ring-[#354B3A]/20 scale-102'
                        : 'border-[#E5E1D8] opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Room Studio CTA Banner */}
            <div className="mt-4 p-5 rounded-2xl bg-[#FAF1EC] border border-[#C47C58]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#C47C58] text-white flex items-center justify-center shrink-0">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-sm text-[#252525]">Want to see how this fits in your room?</h4>
                  <p className="text-xs text-[#777777]">Test spatial clearance and lighting in our 3D Studio</p>
                </div>
              </div>
              <Link
                to={`/room-studio?item=${encodeURIComponent(product.id)}`}
                className="px-4 py-2 rounded-xl bg-[#354B3A] text-white text-xs font-medium hover:bg-[#2B3D2F] transition-colors whitespace-nowrap"
              >
                Launch Room Studio
              </Link>
            </div>
          </div>

          {/* Right Column: Information & Artisan Connect (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              {/* Manufacturer Badge */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase font-bold tracking-widest text-[#C47C58] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  {product.manufacturer}
                </span>
                <span className="flex items-center gap-1 text-xs text-[#777777]">
                  <MapPin className="w-3.5 h-3.5 text-[#C47C58]" />
                  {product.manufacturerCity}
                </span>
              </div>

              {/* Product Title */}
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#252525] mb-3 leading-snug">
                {product.name}
              </h1>

              {/* Rating: only real review aggregates are shown. */}
              <div className="flex items-center gap-2 mb-6">
                {product.reviewCount > 0 ? (
                  <>
                    <div className="flex items-center text-amber-500">
                      <Star className="w-4 h-4 fill-amber-400 stroke-amber-500" />
                    </div>
                    <span className="font-bold text-sm text-[#252525]">
                      {product.rating.toFixed(1)}
                    </span>
                    <span className="text-xs text-[#777777]">
                      ({product.reviewCount}{' '}
                      {product.reviewCount === 1 ? 'client review' : 'client reviews'})
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-[#999999]">
                    No client reviews yet for this piece.
                  </span>
                )}
              </div>

              {/* Price Block */}
              <div className="p-4 rounded-2xl bg-[#F7F5F0] border border-[#E5E1D8] mb-6">
                <span className="text-xs uppercase font-semibold text-[#777777]">Direct Workshop Price</span>
                <div className="flex items-baseline gap-3 mt-1">
                  <span className="text-3xl font-bold text-[#252525]">
                    ₹{product.price.toLocaleString('en-IN')}
                  </span>
                  {product.originalPrice && (
                    <span className="text-sm text-[#777777] line-through">
                      ₹{product.originalPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                  {product.originalPrice && (
                    <span className="text-xs font-bold text-[#C47C58] bg-[#FAF1EC] px-2 py-0.5 rounded-full">
                      Save ₹{(product.originalPrice - product.price).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#777777] mt-1.5">
                  Price is set directly by the workshop. Confirm taxes, delivery and lead
                  time with the maker.
                </p>
              </div>

              {/* Description */}
              <div className="mb-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#252525] mb-2">
                  Artisanal Craftsmanship & Details
                </h3>
                <p className="text-sm text-[#777777] leading-relaxed">
                  {product.description}
                </p>
              </div>

              {/* Specs */}
              <div className="space-y-2.5 text-xs border-y border-[#E5E1D8] py-4 mb-6">
                {product.dimensions && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#777777]">Dimensions:</span>
                    <span className="font-medium text-[#252525] text-right">{product.dimensions}</span>
                  </div>
                )}
                {product.material && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#777777]">Material & Finish:</span>
                    <span className="font-medium text-[#252525] text-right">{product.material}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-[#777777]">Availability:</span>
                  <span
                    className={`font-medium ${
                      product.stock_status === 'out_of_stock'
                        ? 'text-red-600'
                        : product.stock_status === 'made_to_order'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {availability}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#777777]">Artisan hub:</span>
                  <span className="font-medium text-[#252525]">{product.manufacturerCity}</span>
                </div>
              </div>

              {/* Manufacturer information (public fields only) */}
              <div className="mb-6 rounded-2xl border border-[#E5E1D8] bg-[#F7F5F0] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#252525] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#C47C58]" />
                    {product.manufacturer}
                  </span>
                  {product.manufacturerVerified && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <Check className="w-3 h-3" />
                      Verified workshop
                    </span>
                  )}
                </div>
                {product.manufacturerSpecialization && (
                  <p className="text-[11px] text-[#777777] mb-1">
                    <span className="font-semibold text-[#252525]">Specialisation:</span>{' '}
                    {product.manufacturerSpecialization}
                  </p>
                )}
                {product.manufacturerDescription && (
                  <p className="text-[11px] text-[#777777] leading-relaxed">
                    {product.manufacturerDescription}
                  </p>
                )}
              </div>
            </div>

            {/* Actions: Connect to Manufacturer */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleOpenEnquiry}
                className="w-full py-4 rounded-xl bg-[#354B3A] text-white font-semibold text-sm hover:bg-[#2B3D2F] transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>
                  {user ? 'Contact Manufacturer for Custom Quote' : 'Sign in to Contact Manufacturer'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="w-full py-3 rounded-xl border border-[#354B3A]/40 text-[#354B3A] bg-transparent hover:bg-[#354B3A]/5 font-medium text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-[#C47C58] text-[#C47C58]' : ''}`} />
                <span>{wishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
              </button>
            </div>

          </div>
        </div>

      </div>

      {/* Enquiry Modal */}
      {enquiryModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setEnquiryModalOpen(false)}
        >
          <div 
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-8 border border-[#E5E1D8] relative animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setEnquiryModalOpen(false)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-[#777777] hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {enquirySuccess ? (
              <div className="py-8 text-center">
                <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
                  <Check className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#252525] mb-2">
                  Enquiry Delivered!
                </h3>
                <p className="text-xs text-[#777777] max-w-sm mx-auto">
                  Your direct request has been forwarded to <strong>{product.manufacturer}</strong>. They will review your dimensions and reach out shortly.
                </p>
              </div>
            ) : (
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#C47C58] block mb-1">
                  Direct Workshop Enquiry
                </span>
                <h3 className="font-serif text-2xl font-bold text-[#252525] mb-2">
                  Request Customization or Quote
                </h3>
                <p className="text-xs text-[#777777] mb-6">
                  Inquiring about <strong>{product.name}</strong> from {product.manufacturer}.
                </p>

                {enquiryError && (
                  <div
                    className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs"
                    role="alert"
                  >
                    {enquiryError}
                  </div>
                )}

                <form onSubmit={handleEnquirySubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#252525] uppercase tracking-wider mb-1.5">
                      Your Message / Custom Requirements
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={enquiryMessage}
                      onChange={(e) => setEnquiryMessage(e.target.value)}
                      placeholder="e.g. Can this piece be made in custom dimensions (200cm width) with natural teak oil finish? Also inquiring about delivery to Mumbai."
                      className="w-full px-4 py-3 rounded-xl border border-[#E5E1D8] text-xs focus:outline-none focus:border-[#354B3A]"
                    />
                  </div>

                  <div className="p-3 bg-[#F7F5F0] rounded-xl text-[11px] text-[#777777]">
                    Sender: <strong className="text-[#252525]">{profile?.full_name || user?.email || 'Guest Visitor'}</strong>
                  </div>

                  <button
                    type="submit"
                    disabled={enquirySubmitting}
                    className="w-full py-3.5 rounded-xl bg-[#354B3A] text-white font-semibold text-xs hover:bg-[#2B3D2F] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    {enquirySubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending to Workshop...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send Direct Enquiry</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
