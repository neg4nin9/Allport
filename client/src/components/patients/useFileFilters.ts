import { useState, useMemo } from 'react';
import type { PatientFile } from '../../types/patient';
import { isImageFile, isPdfFile } from './fileUtils';

export type FileCategoryFilter = 'all' | 'images' | 'pdfs' | 'docs';
export type SortOption = 'newest' | 'oldest' | 'name' | 'size';

export function useFileFilters(files: PatientFile[]) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FileCategoryFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const normalizedSearchTerm = searchTerm.toLowerCase();

  const filteredFiles = useMemo(() => {
    return files
      .filter((file) => {
        if (searchTerm.trim()) {
          if (
            !file.original_name.toLowerCase().includes(normalizedSearchTerm) &&
            !file.mime_type.toLowerCase().includes(normalizedSearchTerm)
          )
            return false;
        }
        if (categoryFilter === 'images') return isImageFile(file);
        if (categoryFilter === 'pdfs') return isPdfFile(file);
        if (categoryFilter === 'docs') return !isImageFile(file) && !isPdfFile(file);
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (sortBy === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortBy === 'name') return a.original_name.localeCompare(b.original_name);
        if (sortBy === 'size') return b.size - a.size;
        return 0;
      });
  }, [files, searchTerm, normalizedSearchTerm, categoryFilter, sortBy]);

  const { imageCount, pdfCount } = useMemo(
    () => files.reduce(
      (counts, file) => {
        if (isImageFile(file)) counts.imageCount++;
        if (isPdfFile(file)) counts.pdfCount++;
        return counts;
      },
      { imageCount: 0, pdfCount: 0 },
    ),
    [files],
  );

  return {
    searchTerm, setSearchTerm,
    categoryFilter, setCategoryFilter,
    sortBy, setSortBy,
    filteredFiles,
    imageCount,
    pdfCount,
    docCount: files.length - imageCount - pdfCount,
  };
}
