import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';

export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'uploads');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Storage configuration
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const rawBase = path.basename(file.originalname, ext);
    // Sanitize base name to prevent illegal characters in filesystem
    const sanitizedBase = rawBase.replace(/[^a-zA-Z0-9_\-\.]/g, '_').substring(0, 50);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const finalName = `${uniqueSuffix}-${sanitizedBase}${ext}`;
    cb(null, finalName);
  },
});

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.docx',
  '.doc',
  '.txt',
]);

const DANGEROUS_EXTENSIONS = new Set([
  '.exe',
  '.bat',
  '.cmd',
  '.sh',
  '.php',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.pl',
  '.cgi',
  '.jar',
  '.vbs',
  '.ps1',
  '.msi',
  '.dll',
  '.com',
  '.scr',
]);

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
): void => {
  const ext = path.extname(file.originalname).toLowerCase();

  if (DANGEROUS_EXTENSIONS.has(ext)) {
    return cb(
      new Error(
        `Archivo no permitido: Las extensiones ejecutables o de script (${ext}) están estrictamente prohibidas por seguridad clínica.`
      )
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new Error(
        `Tipo de archivo no permitido: '${file.mimetype}' (${ext}). Solo se admiten archivos clínicos válidos (PDF, imágenes JPEG/PNG/WEBP, Word DOC/DOCX y texto plano TXT).`
      )
    );
  }

  cb(null, true);
};

// Multer instance
const multerUpload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25 MB max limit
  },
  fileFilter,
});

/**
 * Middleware wrapper for single file upload with field name 'file'.
 * Gracefully handles Multer errors (e.g. limit exceeded).
 */
export const uploadSingleFile = (req: Request, res: Response, next: NextFunction): void => {
  const upload = multerUpload.single('file');

  upload(req, res, (err: any) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            error: 'Bad Request',
            message: 'El archivo excede el tamaño máximo permitido de 25MB',
          });
          return;
        }
        res.status(400).json({
          error: 'Bad Request',
          message: `Error al subir archivo: ${err.message}`,
        });
        return;
      }

      res.status(400).json({
        error: 'Bad Request',
        message: err.message || 'Error desconocido al subir el archivo',
      });
      return;
    }
    next();
  });
};
