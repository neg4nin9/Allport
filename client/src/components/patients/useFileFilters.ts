import { useState, useMemo } from 'react';
import type { PatientFile } from '../../types/patient';

export type FileCategoryFilter = 'all' | 'images' | 'pdfs' | 'docs';
export type SortOption = 'newest' | 'oldest' | 'name' | 'size';

const isImage = (f: PatientFile) =>
  f.mime_type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(f.original_name);

const isPdf = (f: PatientFile) =>
  f.mime_type.includes('pdf') || /\.pdf$/i.test(f.original_name);

export function useFileFilters(files: PatientFile[]) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FileCategoryFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const filteredFiles = useMemo(() => {
    return files
      .filter((file) => {
        if (searchTerm.trim()) {
          const term = searchTerm.toLowerCase();
          if (
            !file.original_name.toLowerCase().includes(term) &&
            !file.mime_type.toLowerCase().includes(term)
          )
            return false;
        }
        if (categoryFilter === 'images') return isImage(file);
        if (categoryFilter === 'pdfs') return isPdf(file);
        if (categoryFilter === 'docs') return !isImage(file) && !isPdf(file);
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (sortBy === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortBy === 'name') return a.original_name.localeCompare(b.original_name);
        if (sortBy === 'size') return b.size - a.size;
        return 0;
      });
  }, [files, searchTerm, categoryFilter, sortBy]);

  const imageCount = files.filter(isImage).length;
  const pdfCount = files.filter(isPdf).length;
  const docCount = files.length - imageCount - pdfCount;

  return {
    searchTerm, setSearchTerm,
    categoryFilter, setCategoryFilter,
    sortBy, setSortBy,
    filteredFiles,
    imageCount, pdfCount, docCount,
  };
}
