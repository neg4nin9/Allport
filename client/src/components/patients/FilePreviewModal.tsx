import { useEffect, useRef, useState } from 'react';
import { XIcon as X, DownloadSimpleIcon as DownloadSimple, MagnifyingGlassPlusIcon as MagnifyingGlassPlus, MagnifyingGlassMinusIcon as MagnifyingGlassMinus, ArrowClockwiseIcon as ArrowClockwise, ArrowSquareOutIcon as ArrowSquareOut, FileTextIcon as FileText, FileTxtIcon as FileTxt, FileCsvIcon as FileCsv, FileIcon as File, WarningCircleIcon as WarningCircle, ArrowsClockwiseIcon as ArrowsClockwise } from '@phosphor-icons/react';
import type { PatientFile } from '../../types/patient';
import { formatDate } from '../../utils/dateFormat';
import { patientService } from '../../services/patient.service';
import { formatFileSize } from './tagUtils';
import { LoadingStatus } from '../ui/Loading';
import { isImageFile, isPdfFile, isSpreadsheetFile } from './fileUtils';
import { createPortal } from 'react-dom';
import { usePresence } from '../../hooks/usePresence';
import { useFormDialogFocus } from '../ui/useFormDialogFocus';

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

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const { mounted, exiting } = usePresence(isOpen && Boolean(file), 140);
  useFormDialogFocus(isOpen && Boolean(file), 'file-preview-title', onClose);
  const lastFileRef = useRef<PatientFile | null>(null);
  if (file) lastFileRef.current = file;
  const previewFile = file ?? (mounted ? lastFileRef.current : null);

  useEffect(() => {
    if (!isOpen || !file) {
      if (!isOpen && mounted) return;
      if (blobUrl) {
        setBlobUrl(null);
      }
      setTextContent(null);
      setError(null);
      setZoom(1);
      setRotation(0);
      return;
    }

    let isMounted = true;

    const loadContent = async () => {
      setLoading(true);
      setError(null);
      try {
        const blob = await patientService.getFileBlob(file.id);
        if (!isMounted) return;

        const url = URL.createObjectURL(blob);
        setBlobUrl(url);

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

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      isMounted = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, file?.id]);

  useEffect(() => {
    if (mounted) return;
    lastFileRef.current = null;
    if (isOpen) return;
    setBlobUrl(null);
    setTextContent(null);
    setError(null);
    setZoom(1);
    setRotation(0);
  }, [isOpen, mounted]);

  useEffect(() => {
    if (!blobUrl) return;
    return () => URL.revokeObjectURL(blobUrl);
  }, [blobUrl]);

  if (!mounted || !previewFile) return null;

  const isImage = isImageFile(previewFile);
  const isPdf = isPdfFile(previewFile);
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
      onDownload(previewFile);
    } else {
      await patientService.downloadFile(previewFile.id, previewFile.original_name);
    }
  };

  const getFileBadgeIcon = () => {
    if (isPdf) return <FileTxt className="h-5 w-5 text-danger-text" />;
    if (isImage) return <FileText className="h-5 w-5 text-brand-text" />;
    if (isSpreadsheetFile(previewFile)) {
      return <FileCsv className="h-5 w-5 text-brand-mid-text" />;
    }
    return <File className="h-5 w-5 text-ink-muted" />;
  };

  return createPortal((
    <div
      aria-hidden={exiting}
      ref={(element) => {
        if (!element) return;
        element.inert = exiting;
        if (exiting && document.activeElement instanceof HTMLElement && element.contains(document.activeElement)) {
          document.activeElement.blur();
        }
      }}
      className={`${exiting ? 'modal-backdrop-exit' : 'modal-backdrop-enter'} fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#2C2824]/40 p-3 backdrop-blur-[2px] sm:p-4`}
    >
      <div
        role="dialog"
        aria-modal={!exiting}
        aria-hidden={exiting}
        aria-labelledby="file-preview-title"
        className={`${exiting ? 'modal-panel-exit' : 'modal-panel-enter'} relative flex h-[min(88dvh,52rem)] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-[0_18px_44px_-28px_rgba(44,40,36,0.5)]`}
      >
        <div className="flex shrink-0 flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-center gap-3 pr-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted">
              {getFileBadgeIcon()}
            </div>
            <div className="min-w-0">
              <h3
                id="file-preview-title"
                className="truncate font-serif text-base leading-snug tracking-tight text-ink"
                title={previewFile.original_name}
              >
                {previewFile.original_name}
              </h3>
              <p className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-ink-muted">
                <span>{formatFileSize(previewFile.size)}</span>
                <span>-</span>
                <span>Subido el {formatDate(previewFile.created_at)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
            {isImage && (
              <div className="mr-1 flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.5}
                  title="Alejar (-)"
                  aria-label="Alejar imagen"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <MagnifyingGlassMinus className="h-4 w-4" />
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
                  <MagnifyingGlassPlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  title="Girar 90°"
                  aria-label="Girar imagen 90 grados"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <ArrowClockwise className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Restablecer vista"
                  aria-label="Restablecer vista de imagen"
                  className="p-1 rounded text-ink-soft hover:bg-surface-hover hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <ArrowsClockwise className="h-3.5 w-3.5" />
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
                <ArrowSquareOut className="h-3.5 w-3.5" />
                Pestaña
              </a>
            )}

            <button
              type="button"
              onClick={handleDownloadClick}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3F5E4D] text-xs font-semibold text-white hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              <DownloadSimple className="h-3.5 w-3.5" />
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

        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-surface-muted p-2 sm:p-4">
          {loading && (
            <LoadingStatus
              label="Cargando vista previa del documento..."
              spinnerSize="xl"
              className="flex-col gap-3 text-ink-soft"
            />
          )}

          {!loading && error && (
            <div className="max-w-md p-6 bg-surface rounded-lg border border-danger-border text-center space-y-3">
              <WarningCircle className="h-10 w-10 text-danger-text mx-auto" />
              <h4 className="text-sm font-serif font-semibold text-ink">
                Error al abrir la vista previa
              </h4>
              <p className="text-xs text-ink-muted">{error}</p>
              <button
                type="button"
                onClick={handleDownloadClick}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#3F5E4D] text-xs font-semibold text-white rounded-lg hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
              >
                <DownloadSimple className="h-3.5 w-3.5" />
                Descargar directamente
              </button>
            </div>
          )}

          {!loading && !error && blobUrl && isImage && (
            <div className="w-full h-full overflow-auto flex items-center justify-center p-4">
              <img
                src={blobUrl}
                alt={previewFile.original_name}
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
                  title={previewFile.original_name}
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
                  {previewFile.original_name}
                </h4>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Este formato de archivo ({previewFile.mime_type || 'documento'}) no cuenta con
                  visor embebido interactivo en el navegador.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleDownloadClick}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#3F5E4D] text-xs font-semibold text-white rounded-lg hover:bg-[#35503F] active:bg-[#2E4739] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <DownloadSimple className="h-4 w-4" />
                  Descargar para ver en tu equipo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  ), document.body);
}
