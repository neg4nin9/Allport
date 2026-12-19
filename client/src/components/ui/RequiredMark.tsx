interface RequiredMarkProps {
  className?: string;
}

export default function RequiredMark({ className = '' }: RequiredMarkProps) {
  return (
    <span className="group relative inline-flex cursor-help items-center align-middle">
      <span aria-hidden="true" className={`required-mark text-base ${className}`.trim()}>
        *
      </span>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#3F5E4D] px-2 py-1 text-[10px] font-medium normal-case leading-none tracking-normal text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        Obligatorio
      </span>
    </span>
  );
}
