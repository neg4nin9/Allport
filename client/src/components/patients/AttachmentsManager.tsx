import { ErrorPopover } from '../ui/FormFeedback';
import { useState } from 'react';
import { PaperclipIcon as Paperclip, MagnifyingGlassIcon as MagnifyingGlass, GridFourIcon as GridFour, ListIcon as List, ArrowsDownUpIcon as ArrowsDownUp, PlusIcon as Plus, XIcon as X } from '@phosphor-icons/react';
import type { PatientFile } from '../../types/patient';
import FilePreviewModal from './FilePreviewModal';
import AttachmentFilesView from './AttachmentFilesView';
import AttachmentUploadArea from './AttachmentUploadArea';
import { useAttachmentActions } from './useAttachmentActions';
import DeleteFileModal from './DeleteFileModal';
import { Skeleton } from '../ui/Loading';
import { useFileFilters, type SortOption } from './useFileFilters';

interface AttachmentsManagerProps {
  patientId: number;
  title?: string;
  files: PatientFile[];
  loading?: boolean;
  compact?: boolean;
  onFileUploaded?: (file: PatientFile) => void;
  onFileDeleted?: (fileId: number) => void;
  onNotify?: (message: string) => void;
}

export default function AttachmentsManager({
  patientId,
  title,
  files,
  loading = false,
  compact = false,
  onFileUploaded,
  onFileDeleted,
  onNotify,
}: AttachmentsManagerProps) {
  const { searchTerm, setSearchTerm, categoryFilter, setCategoryFilter, sortBy, setSortBy, filteredFiles, imageCount, pdfCount, docCount } = useFileFilters(files);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const {
    showUpload, setShowUpload, isDragging, isUploading, uploadError, setUploadError,
    previewFile, setPreviewFile, fileToDelete, setFileToDelete, isDeleting, fileInputRef,
    handleDragOver, handleDragLeave, handleDrop, handleNativeFileChange,
    handleDeleteConfirm, handleDownloadFile,
  } = useAttachmentActions({ patientId, onFileUploaded, onFileDeleted, onNotify });

  return (
    <div className="fade-enter space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
        <button type="button" onClick={() => setShowUpload(!showUpload)} disabled={isUploading}
          aria-expanded={showUpload} aria-controls="patient-attachment-upload-area" className="primary-action self-start flex-shrink-0 sm:self-auto">
          <span className={`transition-transform duration-150 motion-reduce:transition-none ${showUpload ? 'rotate-90' : ''}`}>
            {showUpload ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          </span>
          {showUpload ? 'Cerrar adjunto' : 'Nuevo documento'}
        </button>
      </div>
      <AttachmentUploadArea
        compact={compact}
        showUpload={showUpload}
        isDragging={isDragging}
        isUploading={isUploading}
        fileInputRef={fileInputRef}
        handleDragOver={handleDragOver}
        handleDragLeave={handleDragLeave}
        handleDrop={handleDrop}
        handleNativeFileChange={handleNativeFileChange}
      />

      {uploadError && (
        <ErrorPopover message={uploadError}>
          <button type="button" onClick={() => setUploadError(null)} className="mt-2 min-h-9 rounded-sm text-xs underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/40">
            Cerrar aviso
          </button>
        </ErrorPopover>
      )}

      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 pt-1">
        <div className="relative w-full sm:w-auto sm:flex-1 max-w-sm">
          <MagnifyingGlass className="absolute left-3 top-2.5 h-4 w-4 text-ink-faint" />
          <input
            autoComplete="off"
            type="text"
            aria-label="Buscar archivos por nombre o tipo"
            placeholder="Buscar por nombre o tipo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-10 w-full pl-9 pr-10 py-2 rounded-lg border border-line-strong bg-surface text-xs text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda de archivos"
              type="button"
              className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded text-ink-faint hover:text-ink text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-1 sm:flex-none items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`pressable min-h-9 px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'all'
                ? 'bg-brand-text text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            Todos ({files.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('images')}
            className={`pressable min-h-9 px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'images'
                ? 'bg-brand-text text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            Imágenes ({imageCount})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('pdfs')}
            className={`pressable min-h-9 px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'pdfs'
                ? 'bg-brand-text text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            PDFs ({pdfCount})
          </button>
          {docCount > 0 && (
            <button
              type="button"
              onClick={() => setCategoryFilter('docs')}
              className={`pressable min-h-9 px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                categoryFilter === 'docs'
                  ? 'bg-brand-text text-white font-semibold'
                  : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
              }`}
            >
              Otros ({docCount})
            </button>
          )}
        </div>

        {!compact && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative flex min-h-10 items-center gap-1.5 bg-surface border border-line-strong hover:border-line-emphasis rounded-lg px-2 py-1.5 sm:px-2.5 sm:py-1 text-xs text-ink-soft transition-colors focus-within:ring-2 focus-within:ring-brand-ring/30" title="Ordenar archivos">
              <ArrowsDownUp className="h-3.5 w-3.5 text-ink-faint" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar archivos por"
                className="absolute inset-0 h-full w-full opacity-0 sm:static sm:h-auto sm:w-auto sm:opacity-100 bg-transparent text-xs font-medium text-ink focus:outline-none cursor-pointer"
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="name">Nombre (A-Z)</option>
                <option value="size">Mayor tamaño</option>
              </select>
            </div>

            <div className="relative hidden sm:flex items-center bg-surface-muted p-0.5 rounded-lg border border-line">
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute bottom-0.5 left-0.5 top-0.5 w-10 rounded-md bg-surface shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none ${viewMode === 'list' ? 'translate-x-10' : ''}`}
              />
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Vista en cuadrícula"
                aria-pressed={viewMode === 'grid'}
                className={`pressable relative z-10 flex min-h-10 min-w-10 items-center justify-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                  viewMode === 'grid'
                    ? 'bg-surface text-brand-text'
                    : 'text-ink-muted hover:text-ink'
                }`}
                title="Vista en cuadrícula"
              >
                <GridFour className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="Vista en lista"
                aria-pressed={viewMode === 'list'}
                className={`pressable relative z-10 flex min-h-10 min-w-10 items-center justify-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                  viewMode === 'list'
                    ? 'bg-surface text-brand-text'
                    : 'text-ink-muted hover:text-ink'
                }`}
                title="Vista en lista"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div
          role="status"
          aria-label="Cargando archivos"
          className={
            compact
              ? 'space-y-2'
              : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5'
          }
        >
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-lg border border-line bg-surface p-4 space-y-2"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton tone="muted" className="h-3 w-1/2" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="rounded-lg border border-dashed border-line-emphasis bg-surface p-8 sm:p-12 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-surface-muted border border-line">
            <Paperclip className="h-5 w-5 text-ink-faint" />
          </div>
          <h4 className="text-sm font-serif font-semibold text-ink">
            {searchTerm || categoryFilter !== 'all'
              ? 'No se encontraron archivos con esos filtros'
              : 'Sin documentos adjuntos'}
          </h4>
          <p className="mt-1 text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
            {searchTerm || categoryFilter !== 'all'
              ? 'Prueba modificando la búsqueda o seleccionando otra categoría.'
              : 'Arrastra archivos o haz clic arriba para archivar análisis, radiografías o consentimientos.'}
          </p>
        </div>
      ) : (
        <div key={`${viewMode}-${categoryFilter}-${sortBy}`} className="fade-enter">
          <AttachmentFilesView
            files={filteredFiles}
            list={compact || viewMode === 'list'}
            setPreviewFile={setPreviewFile}
            setFileToDelete={setFileToDelete}
            handleDownloadFile={handleDownloadFile}
          />
        </div>
      )}

      <FilePreviewModal
        file={previewFile}
        isOpen={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
      />

      {fileToDelete && (
        <DeleteFileModal
          file={fileToDelete}
          isDeleting={isDeleting}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setFileToDelete(null)}
        />
      )}
    </div>
  );
}
