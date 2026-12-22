import {
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface DynamicCollapsibleProps {
  open: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Contenedor que anima su altura al abrir/cerrarse y también cuando cambia
 * el tamaño de su contenido estando abierto (usando un ResizeObserver).
 */
export default function DynamicCollapsible({
  open,
  className = '',
  children,
}: DynamicCollapsibleProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState(0);

  useLayoutEffect(() => {
    const element = contentRef.current;
    if (!element) return;

    const update = () => {
      setContentHeight(element.getBoundingClientRect().height);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={`dynamic-collapsible ${className}`.trim()}
      data-open={open}
      aria-hidden={!open}
      style={{ height: open ? contentHeight : 0 }}
    >
      <div ref={contentRef}>{children}</div>
    </div>
  );
}
