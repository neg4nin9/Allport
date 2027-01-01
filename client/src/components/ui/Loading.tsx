import type { HTMLAttributes } from 'react';

type SpinnerSize = 'sm' | 'md' | 'lg' | 'xl';
type SkeletonTone = 'base' | 'muted';

const spinnerSizes: Record<SpinnerSize, string> = {
  sm: 'h-3.5 w-3.5 border-[1.5px]',
  md: 'h-4 w-4 border-2',
  lg: 'h-6 w-6 border-2',
  xl: 'h-8 w-8 border-2',
};

interface LoadingSpinnerProps {
  size?: SpinnerSize;
  className?: string;
}

export function LoadingSpinner({
  size = 'md',
  className = '',
}: LoadingSpinnerProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-current border-t-transparent motion-reduce:animate-none ${spinnerSizes[size]} ${className}`}
    />
  );
}

interface LoadingStatusProps {
  label: string;
  className?: string;
  spinnerSize?: SpinnerSize;
}

export function LoadingStatus({
  label,
  className = '',
  spinnerSize = 'md',
}: LoadingStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-2 text-sm text-ink-muted ${className}`}
    >
      <LoadingSpinner size={spinnerSize} className="text-brand-text" />
      <span>{label}</span>
    </div>
  );
}

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  tone?: SkeletonTone;
}

export function Skeleton({
  tone = 'base',
  className = '',
  ...props
}: SkeletonProps) {
  const toneClass = tone === 'muted' ? 'bg-surface-muted' : 'bg-surface-hover';

  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded ${toneClass} ${className}`}
      {...props}
    />
  );
}
