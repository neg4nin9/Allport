interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  APP_ENV: 'development' | 'staging' | 'production';
  CLINIC_TIMEZONE?: string;
  /** Lista de orígenes CORS separados por coma; vacío = mismo origen. */
  CORS_ORIGINS?: string;
  MAILERSEND_API_KEY?: string;
  MAILERSEND_FROM_EMAIL?: string;
  MAILERSEND_FROM_NAME?: string;
}
