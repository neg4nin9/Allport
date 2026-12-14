import type { PatientFile } from '../../types/patient';

export function isPdfFile(file: Pick<PatientFile, 'mime_type' | 'original_name'>): boolean {
  return file.mime_type.includes('pdf') || /\.pdf$/i.test(file.original_name);
}

export function isImageFile(file: Pick<PatientFile, 'mime_type' | 'original_name'>): boolean {
  return file.mime_type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(file.original_name);
}

export function isSpreadsheetFile(file: Pick<PatientFile, 'mime_type'>): boolean {
  return (
    file.mime_type.includes('sheet') ||
    file.mime_type.includes('excel') ||
    file.mime_type.includes('csv')
  );
}
