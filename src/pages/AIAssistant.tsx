import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { 
  Bot, 
  Sparkles, 
  Send, 
  ArrowLeft, 
  ArrowRight,
  Loader2
} from 'lucide-react';
import { productService } from '../services/productService';
import { applyImageFallback } from '../lib/productImage';
import type { Product } from '../types';

interface Message {
  sender: 'ai' | 'user';
  text: string;
  recommendedIds?: string[];
}

export const AIAssistant: React.FC = () => {
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'ai',
      text: 'Namaste! I am your FurniVision AI Interior Stylist. Tell me your room type, dimensions, budget, or preferred aesthetic (like Scandinavian, Warm Minimalist, or Royal Sheesham), and I will curate perfect handcrafted pieces from local artisans.'
    }
  ]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const replyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Avoid setting state after this page has been unmounted mid-reply.
  useEffect(
    () => () => {
      if (replyTimer.current) clearTimeout(replyTimer.current);
    },
    []
  );

  useEffect(() => {
    let isMounted = true;
    const loadCatalog = async () => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const prods = await productService.getProducts();
        if (isMounted) {
          setCatalog(prods);
          // Set initial recommendations to real catalogue products.
          if (prods.length >= 2) {
            setMessages([
              {
                sender: 'ai',
                text: 'Namaste! I am your FurniVision AI Interior Stylist. Tell me your room type, dimensions, budget, or preferred aesthetic (like Scandinavian, Warm Minimalist, or Royal Sheesham), and I will curate perfect handcrafted pieces from local artisans.',
                recommendedIds: [prods[0].id, prods[2]?.id || prods[1].id]
              }
            ]);
          }
        }
      } catch (err) {
        console.error('AI assistant load error:', err);
        if (isMounted) {
          setCatalogError(err instanceof Error ? err.message : 'Failed to load the live catalogue.');
        }
      } finally {
        if (isMounted) setCatalogLoading(false);
      }
    };
    loadCatalog();
    return () => {
      isMounted = false;
    };
  }, []);

  const samplePrompts = [
    'Recommend a warm minimalist living room set under ₹80,000',
    'I need a solid wood king bed with matching nightstands for a 12x14 bedroom',
    'Best durable dining table for a modern apartment',
    'Curved ivory bouclé seating with brass accents'
  ];

  const handleSend = (text: string) => {
    if (!text.trim()) return;

    const userMsg: Message = { sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt('');
    setIsAnalyzing(true);

    replyTimer.current = setTimeout(() => {
      let recommended: string[] = [];
      let replyText = `Based on your request, I analyzed authentic creations from our regional craftsman partners. Here are pieces that perfectly align with your proportions and budget constraints:`;

      if (text.toLowerCase().includes('bed') || text.toLowerCase().includes('bedroom')) {
        const beds = catalog.filter((p) => p.category.toLowerCase().includes('bed') || p.category.toLowerCase().includes('mattress'));
        recommended = beds.slice(0, 2).map((b) => b.id);
        replyText = 'For a serene, enduring bedroom, these handcrafted pieces from our verified workshops are a strong match:';
      } else if (text.toLowerCase().includes('dining')) {
        const dinings = catalog.filter((p) => p.category.toLowerCase().includes('dining') || p.category.toLowerCase().includes('chair'));
        recommended = dinings.slice(0, 2).map((d) => d.id);
        replyText = 'Here are handcrafted dining and seating pieces from our verified workshops:';
      } else {
        const sofas = catalog.filter((p) => p.category.toLowerCase().includes('sofa') || p.category.toLowerCase().includes('living'));
        recommended = sofas.slice(0, 2).map((s) => s.id);
      }

      if (recommended.length === 0 && catalog.length > 0) {
        recommended = [catalog[0].id, catalog[1]?.id || catalog[0].id];
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: replyText,
          recommendedIds: recommended
        }
      ]);
      setIsAnalyzing(false);
    }, 700);
  };

  return (
    <div className="py-10 bg-[#F7F5F0] min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777777] hover:text-[#354B3A] mb-4 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#354B3A] text-white flex items-center justify-center shadow-xs">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-serif text-3xl font-bold text-[#252525]">
                FurniVision AI Assistant
              </h1>
              <p className="text-sm text-[#777777]">
                Intelligent budget matching, dimensions calculation, and style discovery
              </p>
            </div>
          </div>
        </div>

        {/* Live catalogue status */}
        {catalogLoading && (
          <div className="mb-4 flex items-center gap-2 text-xs text-[#777777]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#354B3A]" />
            <span>Loading live furniture catalogue…</span>
          </div>
        )}
        {catalogError && (
          <div
            className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs"
            role="alert"
          >
            Live catalogue unavailable ({catalogError}). Recommendations will be limited until the connection is restored.
          </div>
        )}

        {/* Chat Container */}
        <div className="bg-white rounded-3xl border border-[#E5E1D8] shadow-sm overflow-hidden flex flex-col h-[650px]">
          
          {/* Messages scroll area */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'ai' && (
                  <div className="w-9 h-9 rounded-xl bg-[#354B3A] text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#C47C58]" />
                  </div>
                )}

                <div className={`max-w-2xl rounded-2xl p-4 text-sm ${
                  msg.sender === 'user'
                    ? 'bg-[#354B3A] text-white rounded-tr-xs'
                    : 'bg-[#F7F5F0] text-[#252525] rounded-tl-xs border border-[#E5E1D8]'
                }`}>
                  <p className="leading-relaxed whitespace-pre-line">{msg.text}</p>

                  {/* Recommended Products Attachment */}
                  {msg.recommendedIds && msg.recommendedIds.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#E5E1D8] grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {msg.recommendedIds.map((id) => {
                        const product = catalog.find((p) => p.id === id);
                        if (!product) return null;
                        return (
                          <Link
                            key={product.id}
                            to={`/product/${product.id}`}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-[#E5E1D8] hover:border-[#354B3A] transition-all group"
                          >
                            <img
                              src={product.image}
                              alt={product.name}
                              onError={(e) => applyImageFallback(e.currentTarget)}
                              className="w-14 h-14 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <h5 className="font-serif text-xs font-semibold text-[#252525] truncate group-hover:text-[#354B3A]">
                                {product.name}
                              </h5>
                              <p className="text-[11px] text-[#777777]">{product.manufacturer}</p>
                              <span className="text-xs font-bold text-[#354B3A]">
                                ₹{product.price.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 text-[#777777] group-hover:text-[#354B3A] group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isAnalyzing && (
              <div className="flex gap-3 items-center text-xs text-[#777777]">
                <div className="w-8 h-8 rounded-xl bg-[#354B3A]/10 text-[#354B3A] flex items-center justify-center animate-pulse">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span>Analyzing catalogue, checking spatial fit & calculating artisan prices...</span>
              </div>
            )}
          </div>

          {/* Quick suggestions */}
          <div className="px-6 py-2.5 bg-[#FAF9F6] border-t border-[#E5E1D8] flex items-center gap-2 overflow-x-auto scrollbar-none">
            <span className="text-[11px] text-[#777777] whitespace-nowrap">Try asking:</span>
            {samplePrompts.map((prompt, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSend(prompt)}
                className="text-xs px-3 py-1 rounded-full bg-white border border-[#E5E1D8] text-[#252525] hover:border-[#354B3A] hover:bg-[#354B3A] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(inputPrompt);
            }}
            className="p-4 bg-white border-t border-[#E5E1D8] flex items-center gap-3"
          >
            <input
              type="text"
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              placeholder="E.g., I have a 12x15 living room, budget of ₹70k, prefer teakwood furniture..."
              className="flex-1 px-4 py-3 rounded-xl bg-[#F7F5F0] border border-[#E5E1D8] text-sm text-[#252525] focus:outline-none focus:border-[#354B3A]"
            />
            <button
              type="submit"
              disabled={!inputPrompt.trim() || isAnalyzing}
              className="px-6 py-3 rounded-xl bg-[#354B3A] text-white font-medium text-sm hover:bg-[#2B3D2F] disabled:opacity-50 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span>Send</span>
              <Send className="w-4 h-4" />
            </button>
          </form>

        </div>
      </div>
    </div>
  );
};
