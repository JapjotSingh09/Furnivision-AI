import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  Info,
  Layers2,
  Scale,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ROOM_TYPES,
  STYLE_OPTIONS,
  formatINR,
  parseBudget,
  type BudgetSource,
  type RecommendationRequest,
  type RecommendationResponse,
} from '../../supabase/functions/furnivision-ai/contracts.ts';
import { AiNotice } from '../components/AiNotice';
import { ComparisonModal } from '../components/ComparisonModal';
import { DataEmpty, DataSkeleton } from '../components/DataStates';
import { RecommendationCard } from '../components/RecommendationCard';
import { useAuth } from '../hooks/useAuth';
import { useWishlist } from '../context/useWishlist';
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
  // Visible default ceiling. It is marked "untouched" and can never override
  // an explicit budget typed by the user in the search box.
  budget: 60000,
  budgetTouched: false,
  style: 'Warm Minimalist',
  material: '',
  notes: '',
  limit: 6,
};

const suggestedPrompts = [
  'I need a sofa under ₹20,000',
  'Recommend a statement sofa and coffee table under ₹85,000',
  'Find a modern wooden dining table',
  'Suggest furniture for a small bedroom',
  'Warm and neutral interior furniture',
  'Find furniture under ₹60,000',
];

type Status = 'idle' | 'loading' | 'success' | 'error';

const budgetSourceLabel: Record<BudgetSource, string> = {
  manual_filter: 'your manual budget filter',
  prompt: 'your natural-language request',
  default_filter: 'the untouched default filter',
  none: 'no budget ceiling',
};

export const AIAssistant: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { wishlistIds } = useWishlist();
  const navigate = useNavigate();
  const [categories, setCategories] = React.useState<Category[]>([]);
  const [form, setForm] = React.useState<RecommendationRequest>(initialForm);
  const [budgetText, setBudgetText] = React.useState('60,000');
  const [budgetError, setBudgetError] = React.useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = React.useState(false);
  const [status, setStatus] = React.useState<Status>('idle');
  const [result, setResult] = React.useState<RecommendationResponse | null>(null);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [notice, setNotice] = React.useState<{ variant: 'config' | 'error'; title: string; message: string } | null>(null);

  // Comparison state
  const [compareIds, setCompareIds] = React.useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = React.useState(false);

  React.useEffect(() => {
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

  /** Parses Indian currency input; only genuinely invalid values are rejected. */
  const handleBudgetInput = (raw: string) => {
    setBudgetText(raw);
    if (raw.trim() === '') {
      setBudgetError(null);
      setForm((previous) => ({ ...previous, budget: null, budgetTouched: true }));
      return;
    }
    const parsed = parseBudget(raw);
    if (parsed === null) {
      setBudgetError('Enter a positive INR amount, e.g. ₹60,000 or 1,00,000.');
      return;
    }
    setBudgetError(null);
    setForm((previous) => ({ ...previous, budget: parsed, budgetTouched: true }));
  };

  const handleBudgetBlur = () => {
    if (budgetError) return;
    setBudgetText(form.budget == null ? '' : formatINR(form.budget).replace('₹', ''));
  };

  const handlePromptSelect = (promptText: string) => {
    // Build the next request synchronously — never read state after setState.
    const nextRequest: RecommendationRequest = { ...form, prompt: promptText };
    setForm(nextRequest);
    void runRecommendation(nextRequest);
  };

  const toggleCompare = (product: Product) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      }
      if (prev.length >= 4) {
        window.alert('You can compare up to 4 products at a time.');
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
    if (budgetError) return;

    setStatus('loading');
    setNotice(null);
    setResult(null);
    setProducts([]);
    setCompareIds([]);

    try {
      // The exact budget shown in the filter is the one sent to the Edge
      // Function, together with whether the visitor changed it by hand.
      const request: RecommendationRequest = {
        ...requestData,
        budget: requestData.budget ?? null,
        budgetTouched: requestData.budgetTouched === true,
        userPreferences: { wishlistProductIds: wishlistIds },
      };
      const response = await aiService.recommend(request);

      // Grounding: strictly fetch real database products using verified IDs.
      const matched = await productService.getProductsByIds(response.items.map((item) => item.productId));

      // Synchronise the visible filter with the ceiling the engine actually
      // used, so the UI can never disagree with the recommendation pipeline.
      const appliedBudget = response.effectiveBudget ?? response.extractedIntent?.max_budget ?? null;
      const appliedSource: BudgetSource =
        response.budgetSource ?? (appliedBudget !== null ? 'prompt' : 'none');
      setForm((previous) => ({ ...previous, budget: appliedBudget, budgetTouched: false }));
      setBudgetText(appliedBudget === null ? '' : formatINR(appliedBudget).replace('₹', ''));
      setBudgetError(null);

      setResult({ ...response, effectiveBudget: appliedBudget, budgetSource: appliedSource });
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
  const appliedBudget = result?.effectiveBudget ?? null;
  const appliedSource = result?.budgetSource ?? 'none';

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen pb-28">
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

          <div className="relative overflow-hidden rounded-[28px] bg-[#354B3A] px-6 py-8 sm:px-10 sm:py-10 text-white shadow-lg">
            <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-[#C47C58]/20 blur-3xl pointer-events-none" />
            <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-white/5 blur-3xl pointer-events-none" />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-widest text-[#FAF1EC] mb-4">
                  <Sparkles className="w-3.5 h-3.5 text-[#C47C58]" />
                  Phase 5 · Smart Search
                </span>
                <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] leading-tight font-medium tracking-tight">
                  Describe it. We&apos;ll find the real pieces.
                </h1>
                <p className="mt-3 text-sm sm:text-base text-emerald-100/80 max-w-2xl leading-relaxed">
                  Ask in plain language. Gemini extracts your intent, then we filter and rank
                  only verified Supabase catalogue products — with the exact budget you asked for.
                </p>
              </div>
              <div className="lg:col-span-4 flex flex-wrap gap-2 lg:justify-end">
                <span className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C47C58]" /> Live catalogue
                </span>
                <span className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-[11px] font-semibold text-white flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#C47C58]" /> No invented prices
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Suggested natural-language prompts */}
        <div className="mb-6 rounded-3xl bg-white border border-[#E5E1D8] shadow-xs p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-[#C47C58]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#777777]">
              Suggested natural-language searches
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {suggestedPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                onClick={() => handlePromptSelect(promptText)}
                className="group inline-flex items-center gap-2 text-xs px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-[#3D3D3D] hover:border-[#354B3A] hover:bg-[#EBF0EC] hover:text-[#354B3A] transition-all cursor-pointer"
              >
                <Search className="w-3 h-3 text-[#C47C58]" />
                {promptText}
                <ArrowRight className="w-3 h-3 opacity-0 -ml-1 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Search & brief input panel */}
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              void runRecommendation(form);
            }}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E5E1D8] shadow-xs p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between pb-1 border-b border-[#E5E1D8]/60">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#EBF0EC] text-[#354B3A] flex items-center justify-center">
                  <Search className="w-4 h-4" />
                </span>
                <h2 className="font-serif text-lg font-semibold text-[#252525]">Smart recommendation</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#777777] hover:text-[#354B3A] transition-colors cursor-pointer"
                aria-expanded={showAdvanced}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {showAdvanced ? 'Hide filters' : 'Advanced filters'}
                {showAdvanced ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            </div>

            {/* Main natural-language search */}
            <div>
              <label htmlFor="ai-prompt" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                What are you looking for?
              </label>
              <textarea
                id="ai-prompt"
                rows={5}
                value={form.prompt || ''}
                onChange={(e) => update('prompt', e.target.value)}
                placeholder="e.g. I have a 14x16 ft living room with warm wooden floors and a budget of ₹85,000. Recommend a statement sofa and coffee table with clean lines."
                className="w-full px-4 py-3.5 rounded-2xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] resize-none focus:outline-none focus:border-[#354B3A] focus:ring-2 focus:ring-[#354B3A]/10 leading-relaxed"
              />
              <p className="mt-1.5 text-[11px] text-[#999999] text-right">
                {(form.prompt || '').length}/1000
              </p>
            </div>

            {/* Advanced filters (collapsible) */}
            {showAdvanced && (
              <div className="space-y-4 pt-4 border-t border-[#E5E1D8]/60">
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
                    <div className={`flex items-center rounded-xl bg-[#FAF9F6] border ${budgetError ? 'border-rose-400' : 'border-[#E5E1D8]'} focus-within:border-[#354B3A] transition-colors`}>
                      <span className="pl-3.5 text-sm font-semibold text-[#354B3A]">₹</span>
                      <input
                        id="budget"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={budgetText}
                        onChange={(event) => handleBudgetInput(event.target.value)}
                        onBlur={handleBudgetBlur}
                        aria-invalid={Boolean(budgetError)}
                        placeholder="No limit"
                        className="w-full px-2 py-2.5 bg-transparent text-sm text-[#252525] focus:outline-none"
                      />
                    </div>
                    {budgetError ? (
                      <p className="mt-1 text-[11px] text-rose-600">{budgetError}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-[#999999] leading-relaxed">
                        {form.budgetTouched
                          ? 'Manual filter — this overrides a budget in your prompt.'
                          : 'Default ceiling. A budget stated in your prompt overrides it.'}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="style" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-1.5">
                      Design style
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
              disabled={status === 'loading' || Boolean(budgetError)}
              className="w-full py-3.5 rounded-2xl bg-[#354B3A] text-white text-sm font-semibold hover:bg-[#2B3D2F] disabled:opacity-60 transition-all cursor-pointer shadow-sm flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[#C47C58]" />
              {status === 'loading' ? 'Analyzing and matching catalogue…' : 'Find Real Matches'}
              <ArrowRight className="w-4 h-4 text-[#C47C58]" />
            </button>

            {!isAuthenticated && (
              <p className="text-[11px] text-[#777777] text-center -mt-2">
                Sign in to run AI recommendations. Browsing stays public.
              </p>
            )}
            {wishlistIds.length > 0 && (
              <p className="text-[11px] text-[#556B5A] flex items-center justify-center gap-1.5">
                <Heart className="w-3 h-3 text-[#C47C58]" />
                Your {wishlistIds.length} saved piece{wishlistIds.length === 1 ? '' : 's'} are included as context.
              </p>
            )}
          </form>

          {/* Results panel */}
          <div className="lg:col-span-7 space-y-5">
            {notice && (
              <AiNotice
                variant={notice.variant}
                title={notice.title}
                message={notice.message}
                onRetry={() => void runRecommendation(form)}
              />
            )}

            {status === 'loading' && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-white border border-[#E5E1D8] p-5 shadow-xs flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-[#C47C58] animate-pulse shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#252525]">AI intelligence working…</p>
                    <p className="text-xs text-[#777777]">
                      Extracting intent, applying your budget ceiling, verifying availability and ranking compatibility.
                    </p>
                  </div>
                </div>
                <DataSkeleton count={3} />
              </div>
            )}

            {status === 'idle' && !notice && (
              <div className="rounded-3xl border border-dashed border-[#E5E1D8] bg-white/70 p-10 text-center">
                <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#EBF0EC] text-[#354B3A] flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-serif text-xl text-[#252525] mb-2">Your matched pieces will appear here</h3>
                <p className="text-sm text-[#777777] max-w-md mx-auto">
                  Describe your space and budget above, or pick a suggested prompt to see verified recommendations.
                </p>
              </div>
            )}

            {status === 'success' && result && (
              <div className="space-y-5">
                {/* Effective budget — the single source of truth for this search */}
                <div className="rounded-2xl bg-[#354B3A] border border-[#354B3A]/20 p-5 text-white shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#FAF1EC]/70">
                        Effective budget applied
                      </span>
                      <p className="font-serif text-2xl mt-1">
                        {appliedBudget === null ? 'No budget ceiling' : formatINR(appliedBudget)}
                      </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-white">
                      From {budgetSourceLabel[appliedSource]}
                    </span>
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-[11px] text-emerald-100/75 leading-relaxed">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C47C58]" />
                    {appliedBudget === null
                      ? 'No ceiling was applied to this search.'
                      : `Only catalogue pieces priced at or below ${formatINR(appliedBudget)} were returned. The budget filter above now shows the same value.`}
                  </p>
                </div>

                {/* Structured intent indicators */}
                {result.extractedIntent && (
                  <div className="rounded-2xl bg-[#EBF0EC] border border-[#354B3A]/15 p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-3.5 h-3.5 text-[#354B3A]" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#354B3A]">
                        Extracted AI intent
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
                      {appliedBudget !== null && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Budget: Up to {formatINR(appliedBudget)}
                        </span>
                      )}
                      {result.extractedIntent.room_size && (
                        <span className="px-2.5 py-1 rounded-lg bg-white/80 border border-[#354B3A]/10 font-medium">
                          Scale: {result.extractedIntent.room_size}
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-[#556B5A] leading-relaxed">{result.summary}</p>
                  </div>
                )}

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
                  availability come directly from FurniVision&apos;s live database — no product is invented.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating comparison bar */}
      {compareIds.length >= 2 && (
        <aside
          aria-label="Product comparison panel"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#252525] text-white px-6 py-3.5 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-4"
        >
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#C47C58]" />
            <span className="text-xs font-semibold">{compareIds.length} pieces selected</span>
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

      <ComparisonModal
        products={comparedProducts}
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        onRemoveProduct={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
      />
    </div>
  );
};
