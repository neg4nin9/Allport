const API_BASE = '/api';

interface ApiOptions extends RequestInit {
  skipAuth?: boolean;
  retries?: number;
  retryDelayMs?: number;
}

export interface ApiErrorDetail {
  path?: string;
  message?: string;
}

class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
    public requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Sleep helper for backoff delay.
 */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
  const { skipAuth: _skipAuth, retries, retryDelayMs = 400, ...fetchOptions } = options;

  const method = (fetchOptions.method || 'GET').toUpperCase();
  // By default, retry GET requests up to 2 times; mutations 0 times unless specified
  const maxRetries = retries !== undefined ? retries : (method === 'GET' ? 2 : 0);

  const headers = new Headers(fetchOptions.headers);
  if (!(fetchOptions.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const config: RequestInit = {
    credentials: 'include',
    ...fetchOptions,
    headers,
  };

  let attempt = 0;

  while (true) {
    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);

      if (!response.ok) {
        // Only retry server errors (502, 503, 504) if attempts remain
        const retryableHttpStatus = [502, 503, 504].includes(response.status);
        if (retryableHttpStatus && attempt < maxRetries) {
          attempt++;
          const jitter = Math.random() * 100;
          const delay = retryDelayMs * Math.pow(2, attempt - 1) + jitter;
          console.warn(`[API] Intento ${attempt}/${maxRetries} falló (${response.status}). Reintentando en ${Math.round(delay)}ms...`);
          await sleep(delay);
          continue;
        }

        const errorBody =
          (await response.json().catch(() => null)) as
            | { message?: string; details?: unknown; request_id?: string }
            | null;
        throw new ApiError(
          response.status,
          errorBody?.message || `HTTP ${response.status}`,
          errorBody?.details,
          errorBody?.request_id,
        );
      }

      return response.json();
    } catch (err: any) {
      if (err instanceof ApiError) {
        throw err;
      }

      // Network errors (fetch failed, server offline)
      if (attempt < maxRetries) {
        attempt++;
        const jitter = Math.random() * 100;
        const delay = retryDelayMs * Math.pow(2, attempt - 1) + jitter;
        console.warn(`[API] Error de red. Intento ${attempt}/${maxRetries}. Reintentando en ${Math.round(delay)}ms...`);
        await sleep(delay);
        continue;
      }

      throw new ApiError(0, err.message || 'Error de conexión con el servidor');
    }
  }
}

export const api = {
  get: <T>(endpoint: string, options?: ApiOptions) =>
    request<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    }),

  put: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    }),

  patch: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    }),

  delete: <T>(endpoint: string, body?: unknown, options?: ApiOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'DELETE',
      body: body instanceof FormData ? body : (body !== undefined ? JSON.stringify(body) : undefined),
    }),
};

export interface Paginated<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

export { ApiError };
