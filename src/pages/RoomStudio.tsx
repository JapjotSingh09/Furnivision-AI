import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  Eye,
  ImagePlus,
  Layers2,
  Loader2,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  type RoomAnalysis,
} from '../../supabase/functions/furnivision-ai/contracts.ts';
import { AiNotice } from '../components/AiNotice';
import { DataEmpty, DataError, DataLoading } from '../components/DataStates';
import { RecommendationCard } from '../components/RecommendationCard';
import { useAuth } from '../hooks/useAuth';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';
import { validateRoomImageFile } from '../lib/fileValidation';
import { applyImageFallback } from '../lib/productImage';
import {
  AiInvalidRequestError,
  AiNotConfiguredError,
  AiProviderError,
  AiUnavailableError,
  aiService,
} from '../services/aiService';
import { productService } from '../services/productService';
import { storageService } from '../services/storageService';
import type { Product } from '../types';

type UploadState = 'idle' | 'uploading' | 'success' | 'error';
type AnalysisState = 'idle' | 'loading' | 'success' | 'error';

interface Notice {
  variant: 'config' | 'error' | 'info';
  title: string;
  message: string;
}

export const RoomStudio: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const selectedItemId = searchParams.get('item');
  const { user, isAuthenticated } = useAuth();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [localOnly, setLocalOnly] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [notes, setNotes] = useState('');
  const [analysis, setAnalysis] = useState<RoomAnalysis | null>(null);
  const [analysisModel, setAnalysisModel] = useState<string | null>(null);
  const [analysisState, setAnalysisState] = useState<AnalysisState>('idle');
  const [analysisNotice, setAnalysisNotice] = useState<Notice | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const products = await productService.getProducts();
        if (!active) return;
        setCatalog(products);
        setSelectedProduct(products.find((product) => product.id === selectedItemId) || products[0] || null);
      } catch (err) {
        if (active) setCatalogError(err instanceof Error ? err.message : 'Failed to load the furniture catalogue.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [selectedItemId, reloadKey]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    []
  );

  const requestSignIn = () => {
    window.dispatchEvent(new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'room-studio-requires-auth' } }));
  };

  const handleFile = async (candidate: File) => {
    if (!isAuthenticated || !user) {
      requestSignIn();
      return;
    }

    setUploadError(null);
    const validation = validateRoomImageFile(candidate);
    if (!validation.valid) {
      setUploadState('error');
      setUploadError(validation.error || 'Invalid image file.');
      return;
    }

    setUploadState('uploading');
    try {
      const result = await storageService.uploadRoomImage(candidate, user.id);
      if (result.error) throw new Error(result.error);

      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = result.previewUrl;
      setPreviewUrl(result.previewUrl);
      setImagePath(result.path);
      // When Supabase is not configured we can only show a local preview.
      setLocalOnly(!result.path);
      setUploadState('success');

      // A new photograph invalidates any previous analysis.
      setAnalysis(null);
      setAnalysisModel(null);
      setAnalysisState('idle');
      setAnalysisNotice(null);
      setShowOriginal(false);
    } catch (err) {
      setUploadState('error');
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const clearImage = async () => {
    if (imagePath) {
      // Best-effort cleanup; RLS only permits deleting the caller's own object.
      await storageService.deleteRoomImage(imagePath);
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setPreviewUrl(null);
    setImagePath(null);
    setLocalOnly(false);
    setUploadState('idle');
    setUploadError(null);
    setAnalysis(null);
    setAnalysisState('idle');
    setAnalysisNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const runAnalysis = async () => {
    if (!isAuthenticated) {
      requestSignIn();
      return;
    }
    if (!imagePath) {
      setAnalysisNotice({
        variant: 'info',
        title: 'Upload a room photograph first',
        message: 'The analyser needs a saved room image. Local-only previews cannot be analysed.',
      });
      return;
    }

    setAnalysisState('loading');
    setAnalysisNotice(null);
    try {
      const response = await aiService.analyzeRoom({ imagePath, notes });
      setAnalysis(response.analysis);
      setAnalysisModel(response.model);
      setAnalysisState('success');
    } catch (err) {
      if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
        setAnalysisNotice({ variant: 'config', title: 'AI room analysis is not configured yet', message: err.message });
      } else if (err instanceof AiProviderError || err instanceof AiInvalidRequestError) {
        setAnalysisNotice({ variant: 'error', title: 'Analysis could not be completed', message: err.message });
      } else {
        setAnalysisNotice({
          variant: 'error',
          title: 'Something went wrong',
          message: err instanceof Error ? err.message : 'Unexpected AI service error.',
        });
      }
      setAnalysisState('error');
    }
  };

  const suggestedProducts = analysis
    ? catalog.filter((product) =>
        analysis.suitableCategories.some((name) =>
          product.category.toLowerCase().includes(name.toLowerCase()) ||
          name.toLowerCase().includes(product.category.toLowerCase())
        )
      )
    : [];

  const overlayActive = Boolean(previewUrl && selectedProduct && !showOriginal);

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FAF1EC] border border-[#C47C58]/20 text-[#C47C58] text-xs font-bold uppercase tracking-widest mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Room Studio
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#252525]">
                Visualise furniture in your room
              </h1>
              <p className="text-sm text-[#777777] mt-1">
                Upload a photograph, get an AI read of the space, then preview real catalogue pieces against it.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#777777]">
              <ShieldCheck className="w-4 h-4 text-[#354B3A]" />
              Private by default — only you can access your uploads
            </div>
          </div>
        </div>

        {catalogLoading && <DataLoading label="Preparing the studio…" className="py-24" />}
        {catalogError && (
          <DataError message={catalogError} onRetry={() => setReloadKey((key) => key + 1)} className="my-12" />
        )}

        {!catalogLoading && !catalogError && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Visual canvas */}
            <div className="lg:col-span-8 space-y-4">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  const dropped = event.dataTransfer.files[0];
                  if (dropped) void handleFile(dropped);
                }}
                className={`relative aspect-[16/10] rounded-3xl overflow-hidden border-2 border-dashed shadow-sm flex items-center justify-center transition-colors ${
                  isDragging ? 'border-[#354B3A] bg-[#EBF0EC]' : 'border-[#E5E1D8] bg-[#ECE8E0]'
                }`}
              >
                {previewUrl ? (
                  <>
                    <img src={previewUrl} alt="Your uploaded room" className="w-full h-full object-contain" />
                    {overlayActive && selectedProduct && (
                      <img
                        src={selectedProduct.image}
                        alt={`${selectedProduct.name} conceptual overlay`}
                        onError={(event) => applyImageFallback(event.currentTarget)}
                        className="absolute left-1/2 bottom-[12%] -translate-x-1/2 w-1/3 max-h-[55%] object-contain opacity-85 drop-shadow-2xl pointer-events-none"
                      />
                    )}

                    <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                      {overlayActive ? (
                        <span className="px-3 py-1.5 rounded-xl bg-[#C47C58] text-white text-[11px] font-bold shadow-xs">
                          CONCEPTUAL OVERLAY — not an AI render
                        </span>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl bg-white/90 text-[#252525] text-[11px] font-bold shadow-xs">
                          ORIGINAL PHOTOGRAPH — preserved
                        </span>
                      )}
                      {analysis && (
                        <span className="px-3 py-1.5 rounded-xl bg-[#354B3A] text-white text-[11px] font-bold shadow-xs">
                          AI ANALYSIS · {analysisModel}
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-4 inset-x-4 bg-white/95 backdrop-blur-md rounded-2xl p-3 sm:p-4 border border-[#E5E1D8] flex items-center justify-between gap-3 shadow-md">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#354B3A] text-white flex items-center justify-center shrink-0">
                          <Layers2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif text-xs font-bold text-[#252525] truncate">
                            {selectedProduct?.name || 'No product selected'}
                          </p>
                          <p className="text-[11px] text-[#777777] truncate">
                            {selectedProduct?.dimensions || 'Catalogue piece'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowOriginal((value) => !value)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#E5E1D8] text-[11px] font-semibold text-[#354B3A] hover:border-[#354B3A] cursor-pointer"
                        >
                          {showOriginal ? <Layers2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {showOriginal ? 'Show overlay' : 'Show original'}
                        </button>
                        <Link
                          to={selectedProduct ? `/product/${selectedProduct.id}` : '/explore'}
                          className="px-2.5 py-2 rounded-xl bg-[#354B3A] text-white text-[11px] font-semibold hover:bg-[#2B3D2F]"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center p-8">
                    <div className="w-14 h-14 rounded-2xl bg-white text-[#354B3A] flex items-center justify-center mx-auto mb-4 shadow-xs">
                      <Camera className="w-6 h-6" />
                    </div>
                    <p className="font-serif text-lg font-semibold text-[#252525] mb-1">Add a room photograph</p>
                    <p className="text-xs text-[#777777] mb-5">
                      JPG, PNG, WEBP or AVIF · up to 5MB · private to your account
                    </p>
                    <button
                      type="button"
                      onClick={() => (isAuthenticated ? fileInputRef.current?.click() : requestSignIn())}
                      className="px-5 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] cursor-pointer"
                    >
                      {isAuthenticated ? 'Choose a photo' : 'Sign in to upload'}
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-[#999999] leading-relaxed flex gap-2">
                <ScanSearch className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                FurniVision shows an <strong className="font-semibold text-[#777777]">AI-generated analysis</strong> of
                your room and a <strong className="font-semibold text-[#777777]">conceptual product overlay</strong> for
                scale reference. It does not generate a photorealistic render; your original photograph is never altered.
              </p>

              {/* Product overlay switcher */}
              {catalog.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-[#E5E1D8] shadow-2xs">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#777777] block mb-3">
                    Catalogue piece to overlay
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    {catalog.slice(0, 6).map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className={`rounded-xl overflow-hidden border-2 p-1 transition-all cursor-pointer ${
                          selectedProduct?.id === product.id
                            ? 'border-[#354B3A] bg-[#354B3A]/5'
                            : 'border-[#E5E1D8] hover:border-[#777777]'
                        }`}
                        title={product.name}
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          onError={(event) => applyImageFallback(event.currentTarget)}
                          className="w-full h-12 object-cover rounded-lg mb-1"
                        />
                        <span className="block text-[10px] font-medium text-[#252525] truncate">{product.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Controls and analysis */}
            <div className="lg:col-span-4 space-y-5">
              <div className="bg-white rounded-3xl p-6 border border-[#E5E1D8] shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-serif text-lg font-semibold text-[#252525] flex items-center gap-2">
                    <ImagePlus className="w-5 h-5 text-[#354B3A]" /> Room photograph
                  </h2>
                  {uploadState === 'success' && (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-[#354B3A]">
                      <Check className="w-3.5 h-3.5" /> Saved
                    </span>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(event) => {
                    const chosen = event.target.files?.[0];
                    if (chosen) void handleFile(chosen);
                  }}
                />

                {!previewUrl && (
                  <button
                    type="button"
                    onClick={() => (isAuthenticated ? fileInputRef.current?.click() : requestSignIn())}
                    className="w-full py-3 rounded-xl border border-dashed border-[#C2BBB0] text-xs font-semibold text-[#354B3A] hover:border-[#354B3A] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    Select a photograph
                  </button>
                )}

                {previewUrl && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F7F5F0] border border-[#E5E1D8]">
                      <img src={previewUrl} alt="Upload preview thumbnail" className="w-12 h-12 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#252525] truncate">Room photo ready</p>
                        <p className="text-[11px] text-[#777777]">Stored privately in your account</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void clearImage()}
                        className="w-8 h-8 rounded-lg text-[#777777] hover:bg-red-50 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        aria-label="Remove room photograph"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-2.5 rounded-xl border border-[#E5E1D8] text-xs font-semibold text-[#354B3A] hover:border-[#354B3A] cursor-pointer"
                    >
                      Replace photograph
                    </button>
                  </div>
                )}

                {uploadState === 'uploading' && (
                  <p className="mt-3 flex items-center gap-2 text-[11px] text-[#777777]">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#354B3A]" /> Uploading securely…
                  </p>
                )}
                {uploadState === 'error' && uploadError && (
                  <p className="mt-3 text-[11px] text-red-600" role="alert">{uploadError}</p>
                )}
                {localOnly && uploadState === 'success' && (
                  <p className="mt-3 text-[11px] text-amber-700">
                    Local preview only — storage is not configured, so this image cannot be analysed.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-3xl p-6 border border-[#E5E1D8] shadow-xs">
                <h2 className="font-serif text-lg font-semibold text-[#252525] flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-[#C47C58]" /> AI room analysis
                </h2>

                <label htmlFor="room-notes" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                  Context <span className="normal-case tracking-normal text-[#999999]">(optional)</span>
                </label>
                <textarea
                  id="room-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="e.g. This is our living room; we want a warmer reading corner."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-xs text-[#252525] resize-none focus:outline-none focus:border-[#354B3A]"
                />

                <div className="flex gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => void runAnalysis()}
                    disabled={analysisState === 'loading' || !previewUrl}
                    className="flex-1 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] disabled:opacity-50 cursor-pointer"
                  >
                    {analysisState === 'loading' ? 'Analysing…' : analysis ? 'Regenerate analysis' : 'Analyse room'}
                  </button>
                  {analysis && (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={analysisState === 'loading'}
                      className="px-3 py-2.5 rounded-xl border border-[#E5E1D8] text-[#354B3A] hover:border-[#354B3A] cursor-pointer disabled:opacity-50"
                      title="Regenerate analysis"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {analysisState === 'loading' && (
                  <div className="mt-5 space-y-3 animate-pulse" role="status">
                    <div className="h-3 w-1/3 rounded bg-[#ECE8E0]" />
                    <div className="h-3 w-2/3 rounded bg-[#ECE8E0]" />
                    <div className="h-20 w-full rounded-xl bg-[#ECE8E0]" />
                  </div>
                )}

                {analysisNotice && (
                  <AiNotice
                    variant={analysisNotice.variant}
                    title={analysisNotice.title}
                    message={analysisNotice.message}
                    className="mt-5"
                  />
                )}

                {analysis && analysisState === 'success' && (
                  <div className="mt-5 space-y-4">
                    <div className="rounded-xl bg-[#EBF0EC] border border-[#354B3A]/10 p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#354B3A] mb-2">
                        AI-generated analysis · {analysisModel}
                      </p>
                      <p className="text-xs text-[#252525] leading-relaxed">{analysis.summary}</p>
                    </div>

                    <dl className="space-y-2.5 text-xs">
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#777777]">Room type</dt>
                        <dd className="font-semibold text-right text-[#252525]">{analysis.roomType}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#777777]">Interior style</dt>
                        <dd className="font-semibold text-right text-[#252525]">{analysis.interiorStyle}</dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-[#777777]">Available space</dt>
                        <dd className="font-semibold text-right text-[#252525]">{analysis.availableSpace}</dd>
                      </div>
                    </dl>

                    <AnalysisChips label="Existing furniture" items={analysis.existingFurniture} />
                    <AnalysisChips label="Suitable categories" items={analysis.suitableCategories} accent />

                    {analysis.colorPalette.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-2">Suggested colours</p>
                        <div className="flex flex-wrap gap-2">
                          {analysis.colorPalette.map((color, index) => (
                            <span key={`${color}-${index}`} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full border border-[#E5E1D8] bg-white text-[11px] text-[#3D3D3D]">
                              <span className="w-3 h-3 rounded-full border border-black/10" style={{ backgroundColor: color }} />
                              {color}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {analysis.placement.length > 0 && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-2">Placement ideas</p>
                        <ul className="space-y-2">
                          {analysis.placement.map((row, index) => (
                            <li key={`${row.area}-${index}`} className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8]">
                              <span className="block text-[11px] font-semibold text-[#354B3A]">{row.area}</span>
                              <span className="block text-[11px] text-[#777777] mt-0.5">{row.suggestion}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Recommended furniture alongside the room */}
        {analysis && suggestedProducts.length > 0 && (
          <section className="mt-10">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#252525]">Suggested for your room</h2>
                <p className="text-xs text-[#777777] mt-1">
                  Real catalogue pieces matching the categories identified by the analyser.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {suggestedProducts.slice(0, 6).map((product) => (
                <RecommendationCard
                  key={product.id}
                  product={product}
                  onPreview={(item) => setSelectedProduct(item)}
                />
              ))}
            </div>
          </section>
        )}

        {analysis && suggestedProducts.length === 0 && (
          <div className="mt-10">
            <DataEmpty
              title="No catalogue pieces matched these categories"
              message="The analyser suggested categories that are not currently stocked. Browse the full collection to explore alternatives."
              actionLabel="Browse catalogue"
              onAction={() => navigate('/explore')}
            />
          </div>
        )}
      </div>
    </div>
  );
};

const AnalysisChips: React.FC<{ label: string; items: string[]; accent?: boolean }> = ({ label, items, accent }) => {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#777777] mb-2">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item, index) => (
          <span
            key={`${item}-${index}`}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
              accent ? 'bg-[#FAF1EC] text-[#9A5C3B] border border-[#C47C58]/15' : 'bg-[#F7F5F0] text-[#3D3D3D] border border-[#E5E1D8]'
            }`}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
};
