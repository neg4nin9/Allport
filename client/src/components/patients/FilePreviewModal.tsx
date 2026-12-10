import { useEffect, useState } from 'react';
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ExternalLink,
  FileText,
  FileType,
  FileSpreadsheet,
  File,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { PatientFile } from '../../types/patient';
import { patientService } from '../../services/patient.service';
import { formatFileSize } from './tagUtils';

interface FilePreviewModalProps {
  file: PatientFile | null;
  isOpen: boolean;
  onClose: () => void;
  onDownload?: (file: PatientFile) => void;
}

export default function FilePreviewModal({
  file,
  isOpen,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Image manipulation controls
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (!isOpen || !file) {
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
      }
      setBlobUrl(null);
      setTextContent(null);
      setError(null);
      setZoom(1);
      setRotation(0);
      return;
    }

    let isMounted = true;
    let createdUrl: string | null = null;

    const loadContent = async () => {
      setLoading(true);
      setError(null);
      try {
        const blob = await patientService.getFileBlob(file.id);
        if (!isMounted) return;

        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);

        // If it's plain text, markdown or csv, also read text
        if (
          file.mime_type.includes('text') ||
          file.mime_type.includes('json') ||
          file.mime_type.includes('csv') ||
          file.original_name.endsWith('.txt') ||
          file.original_name.endsWith('.md')
        ) {
          const text = await blob.text();
          if (isMounted) setTextContent(text);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Error fetching file blob:', err);
          setError(err?.message || 'No se pudo cargar la vista previa del archivo.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadContent();

    // Keyboard ESC handler
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      isMounted = false;
      window.removeEventListener('keydown', handleKeyDown);
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [isOpen, file?.id]);

  if (!isOpen || !file) return null;

  const isImage =
    file.mime_type.startsWith('image/') ||
    /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(file.original_name);
  const isPdf =
    file.mime_type.includes('pdf') || /\.pdf$/i.test(file.original_name);
  const isText = Boolean(textContent !== null);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 3));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };

  const handleDownloadClick = async () => {
    if (onDownload) {
      onDownload(file);
    } else {
      await patientService.downloadFile(file.id, file.original_name);
    }
  };

  const getFileBadgeIcon = () => {
    if (isPdf) return <FileType className="h-5 w-5 text-danger-text" />;
    if (isImage) return <FileText className="h-5 w-5 text-brand-text" />;
    if (
      file.mime_type.includes('sheet') ||
      file.mime_type.includes('excel') ||
      file.mime_type.includes('csv')
    ) {
      return <FileSpreadsheet className="h-5 w-5 text-brand-mid-text" />;
    }
    return <File className="h-5 w-5 text-ink-muted" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#2C2824]/55 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="file-preview-title"
        className="relative flex flex-col w-full max-w-5xl h-[88vh] bg-surface rounded-lg overflow-hidden border border-line-strong"
      >
        {/* Header */}
        <div className="flex md:flex-row flex-col items-center justify-between px-5 py-3.5 border-b border-line-soft bg-surface-raised">
          <div className="flex items-center gap-3 min-w-0 pr-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted border border-line">
              {getFileBadgeIcon()}
            </div>
            <div className="min-w-0">
              <h3
                id="file-preview-title"
                className="text-sm font-serif font-semibold text-ink truncate"
                title={file.original_name}
              >
                {file.original_name}
              </h3>
              <p className="text-xs font-mono tabular-nums text-ink-muted flex items-center gap-2">
                <span>{formatFileSize(file.size)}</span>
                <span>•</span>
                <span>Subido el {new Date(file.created_at).toLocaleDateString()}</span>
                {file.mime_type && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[11px] text-ink-faint">
                      {file.mime_type}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 shrink-0 my-0 md:my-1.5">
            {isImage && (
              <div className="flex items-center gap-1 bg-surface border border-line rounded-lg p-1 mr-2">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.5}
                  title="Alejar (-)"
                  aria-label="Alejar imagen"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="text-xs font-mono tabular-nums font-medium text-ink-soft px-1.5">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 3}
                  title="Acercar (+)"
                  aria-label="Acercar imagen"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  title="Girar 90°"
                  aria-label={`Girar imagen 90 grados; posición actual ${rotation} grados`}
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <span
                  className="min-w-10 px-1 text-center text-[11px] font-mono tabular-nums text-ink-muted"
                  aria-live="polite"
                  aria-label={`Giro ${rotation} grados`}
                >
                  {rotation}°
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Restablecer vista"
                  aria-label="Restablecer vista de imagen"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noreferrer"
                title="Abrir en pestaña nueva"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink-soft hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Pestaña
              </a>
            )}

            <button
              type="button"
              onClick={handleDownloadClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3F5E4D] text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover ml-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              title="Cerrar (Esc)"
              aria-label="Cerrar vista previa"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content Viewer Body */}
        <div className="flex-1 bg-surface-muted relative overflow-hidden flex items-center justify-center p-2 sm:p-4">
          {loading && (
            <div className="flex flex-col items-center gap-3 text-ink-soft">
              <Loader2 className="h-8 w-8 animate-spin text-brand-text" />
              <p className="text-sm font-medium">Cargando vista previa del documento...</p>
            </div>
          )}

          {!loading && error && (
            <div className="max-w-md p-6 bg-surface rounded-lg border border-danger-border text-center space-y-3">
              <AlertCircle className="h-10 w-10 text-danger-text mx-auto" />
              <h4 className="text-sm font-serif font-semibold text-ink">
                Error al abrir la vista previa
              </h4>
              <p className="text-xs text-ink-muted">{error}</p>
              <button
                type="button"
                onClick={handleDownloadClick}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#3F5E4D] text-xs font-semibold text-white rounded-lg hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <Download className="h-3.5 w-3.5" />
                Descargar directamente
              </button>
            </div>
          )}

          {!loading && !error && blobUrl && isImage && (
            <div className="w-full h-full overflow-auto flex items-center justify-center p-4">
              <img
                src={blobUrl}
                alt={file.original_name}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transition: 'transform 0.15s ease-out',
                }}
                className="max-h-full max-w-full object-contain rounded border border-line select-none"
              />
            </div>
          )}

          {!loading && !error && blobUrl && isPdf && (
            <div className="w-full h-full rounded-lg overflow-hidden bg-surface border border-line">
              <object
                data={`${blobUrl}#toolbar=1&navpanes=1`}
                type="application/pdf"
                className="w-full h-full"
              >
                <iframe
                  src={`${blobUrl}#toolbar=1`}
                  className="w-full h-full border-0"
                  title={file.original_name}
                >
                  <div className="p-8 text-center">
                    <p className="text-sm text-ink-soft mb-3">
                      Tu navegador no puede incrustar este PDF directamente.
                    </p>
                    <button
                      type="button"
                      onClick={handleDownloadClick}
                      className="px-4 py-2 bg-[#3F5E4D] hover:bg-[#35503F] text-white rounded-lg text-xs font-semibold transition-colors"
                    >
                      Descargar PDF
                    </button>
                  </div>
                </iframe>
              </object>
            </div>
          )}

          {!loading && !error && isText && (
            <div className="w-full h-full bg-surface rounded-lg border border-line p-5 overflow-auto font-mono text-xs text-ink leading-relaxed whitespace-pre-wrap">
              {textContent}
            </div>
          )}

          {!loading && !error && blobUrl && !isImage && !isPdf && !isText && (
            <div className="max-w-md p-8 bg-surface rounded-lg border border-line text-center space-y-4">
              <div className="flex h-14 w-14 mx-auto items-center justify-center rounded-lg bg-surface-muted border border-line">
                {getFileBadgeIcon()}
              </div>
              <div>
                <h4 className="text-base font-serif font-semibold text-ink mb-1">
                  {file.original_name}
                </h4>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Este formato de archivo ({file.mime_type || 'documento'}) no cuenta con
                  visor embebido interactivo en el navegador.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3F5E4D] text-xs font-semibold text-white rounded-lg hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <Download className="h-4 w-4" />
                  Descargar para ver en tu equipo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
