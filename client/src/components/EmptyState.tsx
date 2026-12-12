import type { ElementType, ReactNode } from 'react';

interface EmptyStateProps {
  icon: ElementType;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-lg border border-dashed border-line-emphasis bg-surface text-center ${
        compact ? 'px-5 py-7 sm:px-8' : 'px-6 py-10 sm:px-8'
      } ${className}`}
    >
      <div
        className={`mx-auto mb-3 flex items-center justify-center rounded-md border border-line bg-surface-muted text-brand-text ${
          compact ? 'h-9 w-9' : 'h-11 w-11'
        }`}
      >
        <Icon className={compact ? 'h-4.5 w-4.5' : 'h-5 w-5'} strokeWidth={1.75} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink-muted sm:text-[13px]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
