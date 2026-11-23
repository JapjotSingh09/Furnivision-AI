import React from 'react';
import { AlertTriangle, Info, RefreshCw, Settings2 } from 'lucide-react';

interface AiNoticeProps {
  variant: 'config' | 'error' | 'info';
  title: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

/**
 * Honest status panel for AI features. Used whenever credentials are missing,
 * the Edge Function is not deployed, or a provider call fails — never replaced
 * with a simulated result.
 */
export const AiNotice: React.FC<AiNoticeProps> = ({
  variant,
  title,
  message,
  onRetry,
  className = '',
}) => {
  const styles = {
    config: {
      wrapper: 'bg-amber-50 border-amber-200',
      icon: 'bg-amber-100 text-amber-700',
      title: 'text-amber-900',
      body: 'text-amber-800',
      Icon: Settings2,
    },
    error: {
      wrapper: 'bg-red-50 border-red-200',
      icon: 'bg-red-100 text-red-600',
      title: 'text-red-900',
      body: 'text-red-800',
      Icon: AlertTriangle,
    },
    info: {
      wrapper: 'bg-[#EBF0EC] border-[#354B3A]/15',
      icon: 'bg-white text-[#354B3A]',
      title: 'text-[#252525]',
      body: 'text-[#3D3D3D]',
      Icon: Info,
    },
  }[variant];

  const { Icon } = styles;

  return (
    <div className={`rounded-2xl border p-5 flex gap-3 ${styles.wrapper} ${className}`} role="status">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.icon}`}>
        <Icon className="w-4.5 h-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className={`text-sm font-semibold ${styles.title}`}>{title}</p>
        <p className={`text-xs mt-1 leading-relaxed ${styles.body}`}>{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/80 border border-current/15 text-xs font-semibold hover:bg-white transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        )}
      </div>
    </div>
  );
};
