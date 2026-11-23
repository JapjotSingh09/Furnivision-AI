import React from 'react';
import { AlertCircle, Loader2, PackageOpen, RefreshCw } from 'lucide-react';

interface DataLoadingProps {
  label?: string;
  className?: string;
}

/** Shared loading indicator using the FurniVision palette. */
export const DataLoading: React.FC<DataLoadingProps> = ({
  label = 'Loading handcrafted collection…',
  className = 'py-20',
}) => (
  <div className={`${className} flex flex-col items-center justify-center text-center`}>
    <Loader2 className="w-8 h-8 text-[#354B3A] animate-spin mb-3" />
    <p className="text-xs text-[#777777]">{label}</p>
  </div>
);

interface DataErrorProps {
  message: string;
  onRetry?: () => void;
  className?: string;
}

/** Shared error state. Keeps technical details in the console, friendly copy in the UI. */
export const DataError: React.FC<DataErrorProps> = ({ message, onRetry, className = '' }) => (
  <div
    className={`bg-white rounded-3xl p-10 text-center border border-red-200/70 max-w-xl mx-auto ${className}`}
    role="alert"
  >
    <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
      <AlertCircle className="w-7 h-7" />
    </div>
    <h3 className="font-serif text-xl font-bold text-[#252525] mb-2">
      We couldn’t load this collection
    </h3>
    <p className="text-xs text-[#777777] mb-1">{message}</p>
    <p className="text-[11px] text-[#999999] mb-6">
      Please check your connection and the Supabase table permissions, then try again.
    </p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Try Again
      </button>
    )}
  </div>
);

interface DataEmptyProps {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

interface DataSkeletonProps {
  count?: number;
  className?: string;
}

/** Card-shaped loading placeholders for recommendation / product grids. */
export const DataSkeleton: React.FC<DataSkeletonProps> = ({ count = 3, className = '' }) => (
  <div
    className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 ${className}`}
    aria-label="Loading results"
    role="status"
  >
    {Array.from({ length: count }).map((_, index) => (
      <div
        key={index}
        className="rounded-2xl bg-white border border-[#E5E1D8] overflow-hidden animate-pulse"
      >
        <div className="aspect-[4/3] bg-[#ECE8E0]" />
        <div className="p-5 space-y-3">
          <div className="h-3 w-1/3 rounded bg-[#ECE8E0]" />
          <div className="h-4 w-2/3 rounded bg-[#ECE8E0]" />
          <div className="h-3 w-full rounded bg-[#ECE8E0]" />
          <div className="h-6 w-1/4 rounded bg-[#ECE8E0]" />
        </div>
      </div>
    ))}
  </div>
);

/** Shared empty state. */
export const DataEmpty: React.FC<DataEmptyProps> = ({
  title = 'Nothing here yet',
  message = 'New handcrafted pieces will appear here once they are listed.',
  actionLabel,
  onAction,
  className = '',
}) => (
  <div className={`bg-white rounded-3xl p-10 text-center border border-[#E5E1D8] max-w-xl mx-auto ${className}`}>
    <div className="w-14 h-14 rounded-2xl bg-[#FAF1EC] text-[#C47C58] flex items-center justify-center mx-auto mb-4">
      <PackageOpen className="w-7 h-7" />
    </div>
    <h3 className="font-serif text-xl font-bold text-[#252525] mb-2">{title}</h3>
    <p className="text-xs text-[#777777] mb-6">{message}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="px-6 py-2.5 rounded-xl bg-[#354B3A] text-white text-xs font-semibold hover:bg-[#2B3D2F] transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
