import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  ChevronDown,
  ChevronUp,
  Layers2,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ROOM_TYPES,
  STYLE_OPTIONS,
  type RecommendationRequest,
  type RecommendationResponse,
} from '../../supabase/functions/furnivision-ai/contracts.ts';
import { AiNotice } from '../components/AiNotice';
import { ComparisonModal } from '../components/ComparisonModal';
import { DataEmpty, DataSkeleton } from '../components/DataStates';
import { RecommendationCard } from '../components/RecommendationCard';
import { useAuth } from '../hooks/useAuth';
import { AUTH_REQUIRED_EVENT } from '../lib/authEvents';
import {
  AiInvalidRequestError,
  AiNotConfiguredError,
  AiProviderError,
  AiUnavailableError,
  aiService,
} from '../services/aiService';
import { productService } from '../services/productService';
import type { Category, Product } from '../types';

const initialForm: RecommendationRequest = {
  prompt: '',
  roomType: 'Living room',
  category: '',
  budget: 60000,
  style: 'Warm Minimalist',
  material: '',
  notes: '',
  limit: 6,
};

const suggestedPrompts = [
  'Suggest furniture for my living room',
  'I need a modern wooden dining table',
  'Recommend a sofa under ₹30,000',
  'Suggest furniture for a small bedroom',
  'I prefer minimalist furniture',
  'Recommend furniture for a family of four',
  'Warm and neutral interior furniture',
  'Find furniture under ₹20,000',
];

type Status = 'idle' | 'loading' | 'success' | 'error';

export const AIAssistant: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<RecommendationRequest>(initialForm);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [notice, setNotice] = useState<{ variant: 'config' | 'error'; title: string; message: string } | null>(null);

  // Comparison State
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState(false);

  useEffect(() => {
    let active = true;
    productService
      .getCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((err) => console.error('Could not load categories for the stylist:', err));
    return () => {
      active = false;
    };
  }, []);

  const update = <K extends keyof RecommendationRequest>(key: K, value: RecommendationRequest[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handlePromptSelect = (promptText: string) => {
    setForm((previous) => ({ ...previous, prompt: promptText }));
    void runRecommendation({ ...form, prompt: promptText });
  };

  const toggleCompare = (product: Product) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      }
      if (prev.length >= 4) {
        alert('You can compare up to 4 products at a time.');
        return prev;
      }
      return [...prev, product.id];
    });
  };

  const runRecommendation = async (requestData: RecommendationRequest) => {
    if (!isAuthenticated) {
      window.dispatchEvent(new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'ai-requires-auth' } }));
      return;
    }

    setStatus('loading');
    setNotice(null);
    setResult(null);
    setProducts([]);
    setCompareIds([]);

    try {
      const response = await aiService.recommend(requestData);
      // Grounding: strictly fetch real database products using the verified IDs
      const matched = await productService.getProductsByIds(response.items.map((item) => item.productId));
      setResult(response);
      setProducts(matched);
      setStatus('success');
    } catch (err) {
      if (err instanceof AiNotConfiguredError || err instanceof AiUnavailableError) {
        setNotice({
          variant: 'config',
          title: 'AI styling is not configured yet',
          message: err.message,
        });
      } else if (err instanceof AiProviderError || err instanceof AiInvalidRequestError) {
        setNotice({ variant: 'error', title: 'Could not complete this request', message: err.message });
      } else {
        setNotice({
          variant: 'error',
          title: 'Something went wrong',
          message: err instanceof Error ? err.message : 'Unexpected AI service error.',
        });
      }
      setStatus('error');
    }
  };

  const reasons = new Map((result?.items ?? []).map((item) => [item.productId, item.reason]));
  const scores = new Map((result?.items ?? []).map((item) => [item.productId, item.score]));
  const attributesMap = new Map((result?.items ?? []).map((item) => [item.productId, item.matchedAttributes]));

  const comparedProducts = products.filter((p) => compareIds.includes(p.id));

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#354B3A] text-white flex items-center justify-center shadow-xs">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-bold text-[#252525]">AI Furniture Intelligence</h1>
              <p className="text-sm text-[#777777]">
                Describe what you need in plain English — we extract your intent and recommend real catalogue pieces.
              </p>
            </div>
          </div>
        </div>

        {/* Natural Language Prompt Suggestions */}
        <div className="mb-6 rounded-3xl bg-white border border-[#E5E1D8] shadow-xs p-5">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-[#C47C58]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#777777]">
              Suggested Natural Language Searches
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestedPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                onClick={() => handlePromptSelect(promptText)}
                className="text-xs px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-[#E5E1D8] text-[#3D3D3D] hover:border-[#354B3A] hover:bg-[#EBF0EC] hover:text-[#354B3A] transition-colors cursor-pointer"
              >
                {promptText}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Search & Brief Input Panel */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void runRecommendation(form);
            }}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E5E1D8] shadow-xs p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between pb-1 border-b border-[#E5E1D8]/60">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#354B3A]" />
                <h2 className="font-serif text-lg font-semibold text-[#252525]">Smart Recommendation</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#777777] hover:text-[#354B3A] transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showAdvanced ? 'Hide Filters' : 'Filters'}
                {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {/* Main Natural Language Search Input */}
            <div>
              <label htmlFor="ai-prompt" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                Natural Language Requirement
              </label>
              <textarea
                id="ai-prompt"
                rows={3}
                value={form.prompt || ''}
                onChange={(e) => update('prompt', e.target.value)}
                placeholder="e.g. I need a modern wooden sofa under ₹35,000 for my small living room"
                className="w-full px-4 py-3 rounded-2xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] resize-none focus:outline-none focus:border-[#354B3A] leading-relaxed"
              />
            </div>

            {/* Advanced Filters (Collapsible) */}
            {showAdvanced && (
              <div className="space-y-4 pt-2 border-t border-[#E5E1D8]/60">
                <div>
                  <label htmlFor="room-type" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                    Room type
                  </label>
                  <select
                    id="room-type"
                    value={form.roomType}
                    onChange={(event) => update('roomType', event.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                  >
                    {ROOM_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="category" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                    Category preference
                  </label>
                  <input
                    id="category"
                    list="ai-category-options"
                    value={form.category}
                    onChange={(event) => update('category', event.target.value)}
                    placeholder="Any category (e.g. Sofas & Couches)"
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                  />
                  <datalist id="ai-category-options">
                    {categories.map((category) => (
                      <option key={category.id} value={category.name} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="budget" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                      Max budget (₹)
                    </label>
                    <input
                      id="budget"
                      type="number"
                      min={1}
                      step={1000}
                      value={form.budget ?? ''}
                      onChange={(event) => {
                        const raw = event.target.value;
                        update('budget', raw === '' ? null : Number(raw));
                      }}
                      placeholder="No limit"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="style" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                      Design Style
                    </label>
                    <select
                      id="style"
                      value={form.style}
                      onChange={(event) => update('style', event.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                    >
                      {STYLE_OPTIONS.map((style) => (
                        <option key={style} value={style}>
                          {style}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="notes" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                    Extra notes
                  </label>
                  <input
                    id="notes"
                    maxLength={300}
                    value={form.notes}
                    onChange={(event) => update('notes', event.target.value)}
                    placeholder="Specific wood type, room dimensions, aesthetic..."
                    className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full py-3.5 rounded-2xl bg-[#354B3A] text-white text-sm font-semibold hover:bg-[#2B3D2F] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-4 h-4 text-[#C47C58]" />
              {status === 'loading' ? 'Analyzing and matching catalogue…' : 'Find Real Matches'}
            </button>

            {!isAuthenticated && (
              <p className="text-[11px] text-[#777777] text-center -mt-2">
                Sign in to run AI recommendations. Browsing stays public.
              </p>
            )}
          </form>

          {/* Results Display Panel */}
          <div className="lg:col-span-7 space-y-5">
            {notice && (
              <AiNotice
                variant={notice.variant}
                title={notice.title}
                message={notice.message}
                onRetry={() => void runRecommendation(form)}
              />
            )}

            {/* Loading Indicator */}
            {status === 'loading' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white border border-[#E5E1D8] p-5 shadow-xs flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-[#C47C58] animate-pulse shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">AI Intelligence Working…</p>
                    <p className="text-xs text-[#777777]">
                      Extracting structured intent, verifying catalogue availability, and ranking compatibility.
                    </p>
                  </div>
                </div>
                <DataSkeleton count={3} />
              </div>
            )}

            {/* Idle State */}
            {status === 'idle' && !notice && (
              <DataEmpty
                title="Your matched pieces will appear here"
                message="Enter your furniture requirement above or pick one of the suggested prompts to see verified recommendations."
              />
            )}

            {/* Success State */}
            {status === 'success' && result && (
              <div className="space-y-5">
                {/* Structured Intent Summary */}
                {result.extractedIntent && (
                  <div className="rounded-2xl bg-[#EBF0EC] border border-[#354B3A]/15 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#354B3A]" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#354B3A]">
                        Understood Intent
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs text-[#2B3D2F]">
                      {result.extractedIntent.room_type && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Room: {result.extractedIntent.room_type.replace(/_/g, ' ')}
                        </span>
                      )}
                      {result.extractedIntent.category && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Category: {result.extractedIntent.category.replace(/_/g, ' ')}
                        </span>
                      )}
                      {result.extractedIntent.style && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Style: {result.extractedIntent.style}
                        </span>
                      )}
                      {result.extractedIntent.material && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Material: {result.extractedIntent.material}
                        </span>
                      )}
                      {result.extractedIntent.max_budget && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Budget: Under ₹{result.extractedIntent.max_budget.toLocaleString('en-IN')}
                        </span>
                      )}
                      {result.extractedIntent.room_size && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Scale: {result.extractedIntent.room_size}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-[#556B5A] leading-relaxed">
                      {result.summary}
                    </p>
                  </div>
                )}

                {/* Product Cards */}
                {products.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {products.map((product, index) => (
                      <RecommendationCard
                        key={product.id}
                        product={product}
                        rank={index + 1}
                        reason={reasons.get(product.id)}
                        score={scores.get(product.id)}
                        matchedAttributes={attributesMap.get(product.id)}
                        isSelectedForCompare={compareIds.includes(product.id)}
                        onToggleCompare={toggleCompare}
                        onPreview={(item) => navigate(`/room-studio?item=${encodeURIComponent(item.id)}`)}
                      />
                    ))}
                  </div>
                ) : (
                  <DataEmpty
                    title="No matching pieces found"
                    message={
                      result.summary ||
                      'No live catalogue product matched this brief. Try a broader category, a different style, or a higher budget.'
                    }
                    actionLabel="Browse the full catalogue"
                    onAction={() => navigate('/explore')}
                  />
                )}

                <p className="text-[11px] text-[#999999] leading-relaxed flex gap-2">
                  <Layers2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  The AI matches and explains only. Names, photographs, prices, materials, dimensions, and
                  availability come directly from FurniVision's live database — no product is invented.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Compare Action Bar */}
      {compareIds.length >= 2 && (
        <aside
          aria-label="Product comparison panel"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#252525] text-white px-6 py-3.5 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-4 duration-300"
        >
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#C47C58]" />
            <span className="text-xs font-semibold">
              {compareIds.length} pieces selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCompareOpen(true)}
              className="px-4 py-1.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C47C58]" />
              Smart Compare
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Clear selection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Smart Comparison Modal */}
      <ComparisonModal
        products={comparedProducts}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        onRemoveProduct={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
      />
    </div>
  );
};
