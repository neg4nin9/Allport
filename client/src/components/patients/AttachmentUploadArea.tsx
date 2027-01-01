import type { ChangeEvent, DragEvent, RefObject } from 'react';
import { UploadSimpleIcon as UploadSimple } from '@phosphor-icons/react';
import { LoadingSpinner } from '../ui/Loading';
import DynamicCollapsible from '../ui/DynamicCollapsible';

interface AttachmentUploadAreaProps {
  compact: boolean;
  showUpload: boolean;
  isDragging: boolean;
  isUploading: boolean;
  fileInputRef: RefObject<HTMLInputElement>;
  handleDragOver: (event: DragEvent) => void;
  handleDragLeave: (event: DragEvent) => void;
  handleDrop: (event: DragEvent) => void;
  handleNativeFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

export default function AttachmentUploadArea({
  compact, showUpload, isDragging, isUploading, fileInputRef,
  handleDragOver, handleDragLeave, handleDrop, handleNativeFileChange,
}: AttachmentUploadAreaProps) {
  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleNativeFileChange}
        className="hidden"
        disabled={isUploading}
      />

      <div id="patient-attachment-upload-area">
        <DynamicCollapsible open={showUpload}>
          <div>
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed transition-[transform,border-color,background-color,box-shadow] duration-200 ease-out motion-reduce:transform-none ${
                compact ? 'p-4' : 'p-6 sm:p-8'
              } ${
                isDragging
                  ? 'scale-[1.01] border-brand-border bg-success-tint ring-2 ring-brand-ring/20'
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
            </div>
          </div>
        </DynamicCollapsible>
      </div>

    </>
  );
}
