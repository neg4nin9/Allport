import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import type { PatientFile } from '../../types/patient';
import { patientService } from '../../services/patient.service';

interface AttachmentActionsOptions {
  patientId: number;
  onFileUploaded?: (file: PatientFile) => void;
  onFileDeleted?: (fileId: number) => void;
  onNotify?: (message: string) => void;
}

export function useAttachmentActions({
  patientId, onFileUploaded, onFileDeleted, onNotify,
}: AttachmentActionsOptions) {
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

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processUpload(e.dataTransfer.files);
    }
  };

  const handleNativeFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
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

  return {
    showUpload, setShowUpload, isDragging, isUploading, uploadError, setUploadError,
    previewFile, setPreviewFile, fileToDelete, setFileToDelete, isDeleting, fileInputRef,
    handleDragOver, handleDragLeave, handleDrop, handleNativeFileChange,
    handleDeleteConfirm, handleDownloadFile,
  };
}
