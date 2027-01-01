import type { ReactNode } from 'react';
import RequiredMark from '../ui/RequiredMark';

interface FieldLabelProps {
  htmlFor?: string;
  icon?: ReactNode;
  required?: boolean;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}

export default function FieldLabel({ htmlFor, icon, required, trailing, className = '', children }: FieldLabelProps) {
  const classes = `field-label transition-colors duration-150 focus-within:text-brand-text ${className}`.trim();
  const content = (
    <>
      <span className="flex items-center gap-1.5">
        {icon}
        {children}
        {required && <RequiredMark />}
      </span>
      {trailing}
    </>
  );

  if (htmlFor) {
    return <label htmlFor={htmlFor} className={classes}>{content}</label>;
  }

  return <div className={classes}>{content}</div>;
}

