import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Bot, Layers2, Sparkles } from 'lucide-react';
import {
  ROOM_TYPES,
  STYLE_OPTIONS,
  type RecommendationRequest,
  type RecommendationResponse,
} from '../../supabase/functions/furnivision-ai/contracts.ts';
import { AiNotice } from '../components/AiNotice';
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
  roomType: 'Living room',
  category: '',
  budget: 60000,
  style: 'Warm Minimalist',
  notes: '',
  limit: 6,
};

interface ExampleBrief {
  label: string;
  values: Partial<RecommendationRequest>;
}

const examples: ExampleBrief[] = [
  {
    label: 'Warm minimalist living room · ₹80k',
    values: { roomType: 'Living room', style: 'Warm Minimalist', budget: 80000, category: 'Sofas & Couches', notes: 'Low seating, light walls and a calm, uncluttered feel.' },
  },
  {
    label: 'Solid wood bedroom · ₹60k',
    values: { roomType: 'Bedroom', style: 'Royal Heritage', budget: 60000, category: 'Beds & Bedroom', notes: 'King bed with a warm natural finish.' },
  },
  {
    label: 'Dining set for six · ₹75k',
    values: { roomType: 'Dining room', style: 'Scandinavian', budget: 75000, category: 'Dining Furniture', notes: 'Compact six-seater for an apartment.' },
  },
  {
    label: 'Accent seating · ₹30k',
    values: { roomType: 'Home office', style: 'Contemporary', budget: 30000, category: 'Chairs & Seating', notes: 'One comfortable statement armchair.' },
  },
];

type Status = 'idle' | 'loading' | 'success' | 'error';

export const AIAssistant: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<RecommendationRequest>(initialForm);
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<RecommendationResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [notice, setNotice] = useState<{ variant: 'config' | 'error'; title: string; message: string } | null>(null);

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

  const askAi = async () => {
    if (!isAuthenticated) {
      window.dispatchEvent(new CustomEvent(AUTH_REQUIRED_EVENT, { detail: { reason: 'ai-requires-auth' } }));
      return;
    }

    setStatus('loading');
    setNotice(null);
    setResult(null);
    setProducts([]);

    try {
      const response = await aiService.recommend(form);
      // Resolve ids to real, RLS-visible catalogue rows. Nothing is rendered
      // unless it exists in the database at this moment.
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

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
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
              <h1 className="font-serif text-3xl font-bold text-[#252525]">AI Furniture Stylist</h1>
              <p className="text-sm text-[#777777]">
                Describe your room — we match it to real pieces from the live FurniVision catalogue.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Brief form */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void askAi();
            }}
            className="lg:col-span-5 bg-white rounded-3xl border border-[#E5E1D8] shadow-xs p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-center gap-2 pb-1">
              <Sparkles className="w-4 h-4 text-[#C47C58]" />
              <h2 className="font-serif text-lg font-semibold text-[#252525]">Your room brief</h2>
            </div>

            <div>
              <label htmlFor="room-type" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                Room type
              </label>
              <select
                id="room-type"
                value={form.roomType}
                onChange={(event) => update('roomType', event.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
              >
                {ROOM_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="category" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                Preferred furniture category
              </label>
              <input
                id="category"
                list="ai-category-options"
                value={form.category}
                onChange={(event) => update('category', event.target.value)}
                placeholder="Any category"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
              />
              <datalist id="ai-category-options">
                {categories.map((category) => <option key={category.id} value={category.name} />)}
              </datalist>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="budget" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                  Approximate budget (₹)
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
                <label htmlFor="style" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                  Style
                </label>
                <select
                  id="style"
                  value={form.style}
                  onChange={(event) => update('style', event.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
                >
                  {STYLE_OPTIONS.map((style) => <option key={style} value={style}>{style}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="notes" className="block text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2">
                Anything else? <span className="normal-case tracking-normal text-[#999999]">(optional)</span>
              </label>
              <textarea
                id="notes"
                rows={3}
                maxLength={500}
                value={form.notes}
                onChange={(event) => update('notes', event.target.value)}
                placeholder="Room size, existing pieces, must-haves, materials you like…"
                className="w-full px-4 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#E5E1D8] text-sm text-[#252525] resize-none focus:outline-none focus:border-[#354B3A]"
              />
              <p className="mt-1 text-right text-[10px] text-[#999999]">{form.notes.length}/500</p>
            </div>

            <button
              type="submit"
              disabled={status === 'loading'}
              className="w-full py-3 rounded-xl bg-[#354B3A] text-white text-sm font-semibold hover:bg-[#2B3D2F] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {status === 'loading' ? 'Finding your pieces…' : 'Find my matches'}
            </button>
            {!isAuthenticated && (
              <p className="text-[11px] text-[#777777] text-center -mt-2">
                Sign in to run AI recommendations. Browsing stays public.
              </p>
            )}
          </form>

          {/* Results */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl bg-white border border-[#E5E1D8] shadow-xs p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-3">
                Try an example brief
              </p>
              <div className="flex flex-wrap gap-2">
                {examples.map((example) => (
                  <button
                    key={example.label}
                    type="button"
                    onClick={() => {
                      setForm((previous) => ({ ...previous, ...example.values }));
                      setStatus('idle');
                      setNotice(null);
                    }}
                    className="text-xs px-3 py-1.5 rounded-full bg-[#F7F5F0] border border-[#E5E1D8] text-[#3D3D3D] hover:border-[#354B3A] hover:text-[#354B3A] transition-colors cursor-pointer"
                  >
                    {example.label}
                  </button>
                ))}
              </div>
            </div>

            {notice && (
              <AiNotice
                variant={notice.variant}
                title={notice.title}
                message={notice.message}
                onRetry={() => void askAi()}
              />
            )}

            {status === 'loading' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-[#777777]">
                  <Sparkles className="w-4 h-4 animate-pulse text-[#C47C58]" />
                  AI is comparing your brief with the live catalogue…
                </div>
                <DataSkeleton count={3} />
              </div>
            )}

            {status === 'idle' && !notice && (
              <DataEmpty
                title="Your curated pieces will appear here"
                message="Fill in the brief and the stylist will explain why each real catalogue piece fits your room."
              />
            )}

            {status === 'success' && result && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#EBF0EC] border border-[#354B3A]/10 p-5">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-[#354B3A]" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#354B3A]">
                      AI summary · {result.model}
                    </span>
                  </div>
                  <p className="text-sm text-[#252525] leading-relaxed">{result.summary}</p>
                </div>

                {products.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {products.map((product, index) => (
                      <RecommendationCard
                        key={product.id}
                        product={product}
                        rank={index + 1}
                        reason={reasons.get(product.id)}
                        onPreview={(item) => navigate(`/room-studio?item=${encodeURIComponent(item.id)}`)}
                      />
                    ))}
                  </div>
                ) : (
                  <DataEmpty
                    title="No matching pieces right now"
                    message={result.summary || 'No live catalogue product matched this brief. Try a broader category, a different style or a higher budget.'}
                    actionLabel="Browse the full catalogue"
                    onAction={() => navigate('/explore')}
                  />
                )}

                <p className="text-[11px] text-[#999999] leading-relaxed flex gap-2">
                  <Layers2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  The AI explains the match only. Names, photographs, prices, materials and
                  availability come directly from FurniVision's live database — no product is invented.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
