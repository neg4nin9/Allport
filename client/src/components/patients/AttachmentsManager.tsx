import React, { useState, useRef } from 'react';
import {
  Upload,
  Paperclip,
  FileText,
  FileType,
  FileSpreadsheet,
  File,
  Eye,
  Download,
  Trash2,
  Search,
  LayoutGrid,
  List,
  Loader2,
  AlertTriangle,
  ArrowUpDown,
} from 'lucide-react';
import type { PatientFile } from '../../types/patient';
import { patientService } from '../../services/patient.service';
import { formatDate } from '../../utils/dateFormat';
import FilePreviewModal from './FilePreviewModal';
import DeleteFileModal from './DeleteFileModal';
import { useFileFilters, type SortOption } from './useFileFilters';
import { formatFileSize } from './tagUtils';

interface AttachmentsManagerProps {
  patientId: number;
  files: PatientFile[];
  loading?: boolean;
  compact?: boolean;
  onFileUploaded?: (file: PatientFile) => void;
  onFileDeleted?: (fileId: number) => void;
  onNotify?: (message: string) => void;
}

export default function AttachmentsManager({
  patientId,
  files,
  loading = false,
  compact = false,
  onFileUploaded,
  onFileDeleted,
  onNotify,
}: AttachmentsManagerProps) {
  const { searchTerm, setSearchTerm, categoryFilter, setCategoryFilter, sortBy, setSortBy, filteredFiles, imageCount, pdfCount, docCount } = useFileFilters(files);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Drag & drop state
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Modals state
  const [previewFile, setPreviewFile] = useState<PatientFile | null>(null);
  const [fileToDelete, setFileToDelete] = useState<PatientFile | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // File upload processor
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

  // Drag handlers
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

  // Delete file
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

  // Download file
  const handleDownloadFile = async (file: PatientFile) => {
    try {
      await patientService.downloadFile(file.id, file.original_name);
    } catch (err: any) {
      if (onNotify) onNotify('Error al descargar el archivo.');
    }
  };

  // Render file icon helper
  const renderFileIcon = (file: PatientFile) => {
    if (
      file.mime_type.includes('pdf') ||
      /\.pdf$/i.test(file.original_name)
    ) {
      return <FileType className="h-6 w-6 text-danger-text" />;
    }
    if (
      file.mime_type.startsWith('image/') ||
      /\.(jpg|jpeg|png|gif|webp)$/i.test(file.original_name)
    ) {
      return <FileText className="h-6 w-6 text-brand-text" />;
    }
    if (
      file.mime_type.includes('sheet') ||
      file.mime_type.includes('excel') ||
      file.mime_type.includes('csv')
    ) {
      return <FileSpreadsheet className="h-6 w-6 text-brand-mid-text" />;
    }
    return <File className="h-6 w-6 text-ink-muted" />;
  };

  return (
    <div className="space-y-4">
      {/* Hidden file input for native picking */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleNativeFileChange}
        className="hidden"
        disabled={isUploading}
      />

      {/* Drag & Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center cursor-pointer rounded-lg border-2 border-dashed transition-colors select-none ${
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
              <Loader2 className="h-6 w-6 animate-spin text-brand-text" />
            ) : (
              <Upload className={`${compact ? 'h-5 w-5' : 'h-6 w-6'}`} />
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
                : 'Arrastra y suelta tus archivos aquí'}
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
                o{' '}
                <span className="font-semibold text-brand-text underline decoration-[#C9D9CB] underline-offset-2">
                  explora en tu equipo
                </span>{' '}
                (PDF, imágenes, Word, Excel, hasta 25 MB)
              </>
            )}
          </p>
        </div>
      </div>

      {uploadError && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-danger-tint border border-danger-border text-danger-text text-xs">
          <AlertTriangle className="h-4 w-4 shrink-0 text-danger-text" />
          <span className="flex-1">{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-danger-text hover:text-ink font-bold px-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
          >
            ×
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-faint" />
          <input
            type="text"
            placeholder="Buscar por nombre o tipo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-7 py-1.5 rounded-lg border border-line-strong bg-surface text-xs text-ink placeholder-ink-faint hover:border-line-emphasis focus:border-brand-border focus:outline-none focus:ring-2 focus:ring-brand-ring/20 transition-colors"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2 text-ink-faint hover:text-ink text-xs rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
            >
              ×
            </button>
          )}
        </div>

        {/* Categories Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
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

        {/* View & Sort controls (hidden in compact mode) */}
        {!compact && (
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 bg-surface border border-line-strong hover:border-line-emphasis rounded-lg px-2.5 py-1 text-xs text-ink-soft transition-colors">
              <ArrowUpDown className="h-3.5 w-3.5 text-ink-faint" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Ordenar archivos por"
                className="bg-transparent text-xs font-medium text-ink focus:outline-none cursor-pointer"
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguos</option>
                <option value="name">Nombre (A-Z)</option>
                <option value="size">Mayor tamaño</option>
              </select>
            </div>

            {/* Grid / List Mode */}
            <div className="flex items-center bg-surface-muted p-0.5 rounded-lg border border-line">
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
                <LayoutGrid className="h-3.5 w-3.5" />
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

      {/* Files Content Feed */}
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
              className="rounded-lg border border-line bg-surface p-4 animate-pulse space-y-2"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-surface-hover" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 w-3/4 rounded bg-surface-hover" />
                  <div className="h-3 w-1/2 rounded bg-surface-muted" />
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
        /* List Mode / Compact Table */
        <div className="bg-surface rounded-lg border border-line divide-y divide-line-soft overflow-hidden">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between p-3 hover:bg-surface-raised transition-colors gap-3"
            >
              <div
                onClick={() => setPreviewFile(file)}
                className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted border border-line group-hover:border-success-border group-hover:bg-success-tint transition-colors">
                  {renderFileIcon(file)}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="text-xs font-semibold text-ink truncate group-hover:text-brand-text transition-colors"
                    title={file.original_name}
                  >
                    {file.original_name}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-ink-faint flex items-center gap-2 mt-0.5">
                    <span>{formatFileSize(file.size)}</span>
                    <span>•</span>
                    <span>{formatDate(file.created_at)}</span>
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewFile(file)}
                  className="p-1.5 rounded text-ink-muted hover:text-brand-text hover:bg-success-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  title="Vista previa"
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile(file)}
                  className="p-1.5 rounded text-ink-muted hover:text-brand-text hover:bg-success-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                  title="Descargar archivo"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFileToDelete(file)}
                  className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                  title="Eliminar archivo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Grid Mode (Full cards with metadata) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="flex flex-col justify-between rounded-lg border border-line bg-surface p-4 hover:border-line-emphasis transition-colors"
            >
              <div
                onClick={() => setPreviewFile(file)}
                className="flex items-start gap-3 cursor-pointer group"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-surface-muted border border-line group-hover:bg-success-tint group-hover:border-success-border transition-colors">
                  {renderFileIcon(file)}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className="text-xs font-semibold text-ink truncate group-hover:text-brand-text transition-colors"
                    title={file.original_name}
                  >
                    {file.original_name}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-ink-faint mt-1">
                    <span>{formatFileSize(file.size)}</span>
                    <span>•</span>
                    <span>{formatDate(file.created_at)}</span>
                  </div>
                </div>
              </div>

              {/* Action buttons footer */}
              <div className="mt-3.5 pt-2.5 border-t border-line-soft flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setPreviewFile(file)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-brand-text hover:bg-success-tint rounded px-1.5 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Vista previa
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDownloadFile(file)}
                    className="p-1.5 rounded text-ink-muted hover:text-brand-text hover:bg-success-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring/30"
                    title="Descargar archivo"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFileToDelete(file)}
                    className="p-1.5 rounded text-ink-faint hover:text-danger-text hover:bg-danger-tint transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger-text/30"
                    title="Eliminar archivo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* File Preview Modal */}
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
