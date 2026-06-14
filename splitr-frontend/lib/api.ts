import ky from 'ky';

const api = ky.create({
  prefixUrl: '/api',
  credentials: 'include', // Send cookies
  hooks: {
    afterResponse: [
      async (_request, _options, response) => {
        if (response.status === 401) {
          // Try refresh
          try {
            await ky.post('auth/refresh', {
              prefixUrl: '/api',
              credentials: 'include',
            });
            // Retry original request
            return ky(_request, { ..._options, credentials: 'include' });
          } catch {
            // Redirect to login
            if (typeof window !== 'undefined') {
              window.location.href = '/login';
            }
          }
        }
        return response;
      },
    ],
  },
});

export default api;

// ─── Recursive key converter from snake_case to camelCase ───

function toCamelCase(obj: any): any {
  if (Array.isArray(obj)) {
    return obj.map(toCamelCase);
  }
  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((result, key) => {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      result[camelKey] = toCamelCase(obj[key]);
      return result;
    }, {} as any);
  }
  return obj;
}

// ─── Typed API helpers ───

export async function apiGet<T>(path: string, searchParams?: Record<string, string>): Promise<T> {
  const response = await api.get(path, { searchParams }).json<{ data: T }>();
  return toCamelCase(response.data) as T;
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const response = await api.post(path, { json: body }).json<{ data: T }>();
  return toCamelCase(response.data) as T;
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const response = await api.patch(path, { json: body }).json<{ data: T }>();
  return toCamelCase(response.data) as T;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const response = await api.delete(path).json<{ data: T }>();
  return toCamelCase(response.data) as T;
}
