import { ErrorPopover } from '../ui/FormFeedback';
import React, { useState, useRef } from 'react';
import { UploadSimpleIcon as UploadSimple, PaperclipIcon as Paperclip, FileTextIcon as FileText, FileTxtIcon as FileTxt, FileCsvIcon as FileCsv, FileIcon as File, DownloadSimpleIcon as DownloadSimple, TrashIcon as Trash, MagnifyingGlassIcon as MagnifyingGlass, GridFourIcon as GridFour, ListIcon as List, ArrowsDownUpIcon as ArrowsDownUp, PlusIcon as Plus, XIcon as X } from '@phosphor-icons/react';
import type { PatientFile } from '../../types/patient';
import { patientService } from '../../services/patient.service';
import { formatDate } from '../../utils/dateFormat';
import FilePreviewModal from './FilePreviewModal';
import DeleteFileModal from './DeleteFileModal';
import { LoadingSpinner, Skeleton } from '../ui/Loading';
import { useFileFilters, type SortOption } from './useFileFilters';
import { isImageFile, isPdfFile, isSpreadsheetFile } from './fileUtils';
import { formatFileSize } from './tagUtils';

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
  const [showUpload, setShowUpload] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [previewFile, setPreviewFile] = useState<PatientFile | null>(null);
  const [fileToDelete, setFileToDelete] = useState<PatientFile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const processUpload = async (fileList: FileList | File[]) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setIsUploading(true);

    try {
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        // 25 MB limit
        if (file.size > 25 * 1024 * 1024) {
          throw new Error(`El archivo "${file.name}" supera el límite de 25 MB.`);
        }
        const uploaded = await patientService.uploadFile(patientId, file);
        if (onFileUploaded) {
          onFileUploaded(uploaded);
        }
      }
      if (onNotify) {
        onNotify(
          fileList.length > 1
            ? `${fileList.length} archivos subidos con éxito.`
            : 'Archivo subido con éxito.',
        );
      }
      setShowUpload(false);
    } catch (err: any) {
      console.error('Error al subir archivo:', err);
      const msg = err?.message || 'Error al subir el archivo.';
      setUploadError(msg);
      if (onNotify) onNotify(msg);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processUpload(e.dataTransfer.files);
    }
  };

  const handleNativeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processUpload(e.target.files);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!fileToDelete) return;
    setIsDeleting(true);
    try {
      await patientService.deleteFile(fileToDelete.id);
      if (onFileDeleted) {
        onFileDeleted(fileToDelete.id);
      }
      if (onNotify) {
        onNotify(`Archivo "${fileToDelete.original_name}" eliminado correctamente.`);
      }
      setFileToDelete(null);
    } catch (err: any) {
      const msg = err?.message || 'Error al eliminar el archivo.';
      if (onNotify) onNotify(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDownloadFile = async (file: PatientFile) => {
    try {
      await patientService.downloadFile(file.id, file.original_name);
    } catch (err: any) {
      if (onNotify) onNotify('Error al descargar el archivo.');
    }
  };

  const renderFileIcon = (file: PatientFile) => {
    if (isPdfFile(file)) {
      return <FileTxt className="h-6 w-6 text-danger-text" />;
    }
    if (isImageFile(file)) {
      return <FileText className="h-6 w-6 text-brand-text" />;
    }
    if (isSpreadsheetFile(file)) {
      return <FileCsv className="h-6 w-6 text-brand-mid-text" />;
    }
    return <File className="h-6 w-6 text-ink-muted" />;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
        <button type="button" onClick={() => setShowUpload(!showUpload)} disabled={isUploading}
          aria-expanded={showUpload} className="primary-action self-start flex-shrink-0 sm:self-auto">
          {showUpload ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          {showUpload ? 'Cerrar adjunto' : 'Nuevo documento'}
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleNativeFileChange}
        className="hidden"
        disabled={isUploading}
      />

      {showUpload && <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-colors ${
          compact ? 'p-4' : 'p-6 sm:p-8'
        } ${
          isDragging
            ? 'border-brand-border bg-success-tint ring-2 ring-brand-ring/20'
            : 'border-line-emphasis bg-surface-raised hover:border-brand-border/50 hover:bg-success-tint/60'
        } ${isUploading ? 'pointer-events-none opacity-80' : ''}`}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className={`flex items-center justify-center rounded-lg transition-colors ${
              compact ? 'h-10 w-10 mb-2' : 'h-12 w-12 mb-3'
            } ${
              isDragging
                ? 'bg-[#3F5E4D] text-white'
                : 'bg-surface text-brand-text border border-line'
            }`}
          >
            {isUploading ? (
              <LoadingSpinner size="lg" className="text-brand-text" />
            ) : (
              <UploadSimple className={`${compact ? 'h-5 w-5' : 'h-6 w-6'}`} />
            )}
          </div>

          <h4
            className={`font-serif font-semibold text-ink ${
              compact ? 'text-xs' : 'text-sm'
            }`}
          >
            {isUploading
              ? 'Subiendo documentos...'
              : isDragging
                ? 'Suelta los archivos aquí para cargarlos'
                : 'Agregar documentos'}
          </h4>

          <p
            className={`text-ink-muted mt-0.5 ${
              compact ? 'text-[11px]' : 'text-xs'
            }`}
          >
            {isUploading ? (
              'Guardando en el expediente...'
            ) : (
              <>
                PDF, imágenes, Word o Excel, hasta 25 MB. También puedes arrastrar archivos aquí.
              </>
            )}
          </p>
          {!isUploading && <button type="button" onClick={() => fileInputRef.current?.click()} className="primary-action mt-3">
            <UploadSimple className="h-4 w-4" aria-hidden="true" />Seleccionar archivos
          </button>}
        </div>
      </div>}

      {uploadError && (
        <ErrorPopover message={uploadError}>
          <button type="button" onClick={() => setUploadError(null)} className="mt-2 text-xs underline">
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
            className="w-full pl-9 pr-7 py-1.5 rounded-lg border border-line-strong bg-surface text-xs text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda de archivos"
              className="absolute right-2.5 top-2 text-ink-faint hover:text-ink text-xs rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex min-w-0 flex-1 sm:flex-none items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'all'
                ? 'bg-[#3F5E4D] text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            Todos ({files.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('images')}
            className={`px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'images'
                ? 'bg-[#3F5E4D] text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            Imágenes ({imageCount})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('pdfs')}
            className={`px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
              categoryFilter === 'pdfs'
                ? 'bg-[#3F5E4D] text-white font-semibold'
                : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
            }`}
          >
            PDFs ({pdfCount})
          </button>
          {docCount > 0 && (
            <button
              type="button"
              onClick={() => setCategoryFilter('docs')}
              className={`px-2.5 py-1 rounded text-xs tabular-nums transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
                categoryFilter === 'docs'
                  ? 'bg-[#3F5E4D] text-white font-semibold'
                  : 'bg-surface border border-line text-ink-muted font-medium hover:bg-surface-raised hover:border-line-emphasis hover:text-ink'
              }`}
            >
              Otros ({docCount})
            </button>
          )}
        </div>

        {!compact && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative flex items-center gap-1.5 bg-surface border border-line-strong hover:border-line-emphasis rounded-lg px-2 py-1.5 sm:px-2.5 sm:py-1 text-xs text-ink-soft transition-colors focus-within:ring-2 focus-within:ring-brand-ring/30" title="Ordenar archivos">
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

            <div className="hidden sm:flex items-center bg-surface-muted p-0.5 rounded-lg border border-line">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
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
                className={`p-1.5 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30 ${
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
      ) : compact || viewMode === 'list' ? (
        <div className="bg-surface rounded-lg border border-line divide-y divide-line-soft overflow-hidden">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted border border-line group-hover:border-success-border group-hover:bg-success-tint transition-colors">
                  {renderFileIcon(file)}
                </div>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="break-all text-left text-sm font-semibold text-brand-deep-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                  >
                    {file.original_name}
                  </button>
                  <p className="text-[11px] font-mono tabular-nums text-ink-faint flex items-center gap-2 mt-0.5">
                    <span>{formatFileSize(file.size)}</span>
                    <span>•</span>
                    <span>{formatDate(file.created_at)}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); handleDownloadFile(file); }}
                  className="p-1.5 rounded text-ink-muted hover:text-brand-text hover:bg-success-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  title="Descargar archivo"
                  aria-label={`Descargar ${file.original_name}`}
                >
                  <DownloadSimple className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setFileToDelete(file); }}
                  className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                  title="Eliminar archivo"
                  aria-label={`Eliminar ${file.original_name}`}
                >
                  <Trash className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="flex flex-col rounded-lg border border-line bg-surface p-4 group"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-muted border border-line group-hover:bg-success-tint group-hover:border-success-border transition-colors">
                  {renderFileIcon(file)}
                </div>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="break-all text-left text-sm font-semibold text-brand-deep-text underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-brand-ring/40"
                  >
                    {file.original_name}
                  </button>
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-ink-faint mt-1">
                    <span>{formatFileSize(file.size)}</span>
                    <span>•</span>
                    <span>{formatDate(file.created_at)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); handleDownloadFile(file); }}
                    className="p-1.5 rounded text-ink-muted hover:text-brand-text hover:bg-success-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    title="Descargar archivo"
                    aria-label={`Descargar ${file.original_name}`}
                  >
                    <DownloadSimple className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setFileToDelete(file); }}
                    className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    title="Eliminar archivo"
                    aria-label={`Eliminar ${file.original_name}`}
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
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
