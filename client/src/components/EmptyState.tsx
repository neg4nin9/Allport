import type { ReactNode } from 'react';
import type { Icon as PhosphorIcon } from '@phosphor-icons/react';

interface EmptyStateProps {
  icon: PhosphorIcon;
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
      className={`text-center ${
        compact ? 'px-5 py-7 sm:px-8' : 'px-6 py-10 sm:px-8'
      } ${compact ? '' : 'fade-enter'} ${className}`}
    >
      <Icon
        className={`mx-auto mb-3 text-ink-faint ${compact ? 'h-4 w-4' : 'h-5 w-5'}`}
        weight="regular"
        aria-hidden="true"
      />
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink-muted sm:text-[13px]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
