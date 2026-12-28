import { FileTextIcon as FileText, FileTxtIcon as FileTxt, FileCsvIcon as FileCsv, FileIcon as File, DownloadSimpleIcon as DownloadSimple, TrashIcon as Trash } from '@phosphor-icons/react';
import type { PatientFile } from '../../types/patient';
import { formatDate } from '../../utils/dateFormat';
import { isImageFile, isPdfFile, isSpreadsheetFile } from './fileUtils';
import { formatFileSize } from './tagUtils';

interface AttachmentFilesViewProps {
  files: PatientFile[];
  list: boolean;
  setPreviewFile: (file: PatientFile) => void;
  setFileToDelete: (file: PatientFile) => void;
  handleDownloadFile: (file: PatientFile) => void;
}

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

export default function AttachmentFilesView({
  files: filteredFiles, list, setPreviewFile, setFileToDelete, handleDownloadFile,
}: AttachmentFilesViewProps) {
  return list ? (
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
  );
}
