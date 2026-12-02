import { decodeJwtPayload } from './rbac';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

class ApiClient {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private isRefreshing = false;

  constructor() {
    // Attempt initial hydration from localStorage / cookie on browser side
    if (typeof window !== 'undefined') {
      try {
        const storedToken = localStorage.getItem('cs_access_token');
        if (storedToken) {
          this.accessToken = storedToken;
        }
        const storedRefresh = localStorage.getItem('cs_refresh_token');
        if (storedRefresh) {
          this.refreshToken = storedRefresh;
        }
      } catch {
        // LocalStorage might be unavailable in restricted environments
      }
    }
  }

  setAccessToken(token: string | null) {
    this.accessToken = token;
    if (typeof window !== 'undefined') {
      try {
        if (token) {
          localStorage.setItem('cs_access_token', token);
          document.cookie = `cs_token=${token}; path=/; max-age=604800; SameSite=Lax`;
          const payload = decodeJwtPayload(token);
          if (payload?.role) {
            document.cookie = `cs_role=${payload.role}; path=/; max-age=604800; SameSite=Lax`;
          }
        } else {
          localStorage.removeItem('cs_access_token');
          document.cookie = 'cs_token=; path=/; max-age=0; SameSite=Lax';
          document.cookie = 'cs_role=; path=/; max-age=0; SameSite=Lax';
          document.cookie = 'cs_access_token=; path=/; max-age=0; SameSite=Lax';
          document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
        }
      } catch {
        // ignore cookie/storage errors
      }
    }
  }

  setRefreshToken(token: string | null) {
    this.refreshToken = token;
    if (typeof window !== 'undefined') {
      try {
        if (token) {
          localStorage.setItem('cs_refresh_token', token);
        } else {
          localStorage.removeItem('cs_refresh_token');
        }
      } catch {
        // ignore
      }
    }
  }

  getRefreshToken(): string | null {
    if (!this.refreshToken && typeof window !== 'undefined') {
      try {
        this.refreshToken = localStorage.getItem('cs_refresh_token');
      } catch {
        // ignore
      }
    }
    return this.refreshToken;
  }

  getAccessToken(): string | null {
    if (!this.accessToken && typeof window !== 'undefined') {
      try {
        this.accessToken = localStorage.getItem('cs_access_token');
      } catch {
        // ignore
      }
    }
    return this.accessToken;
  }

  async request<T>(endpoint: string, options?: RequestInit, isRetry = false): Promise<T> {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const headers: Record<string, string> = {
      ...(options?.headers as Record<string, string>),
    };

    const token = this.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Do not set Content-Type for FormData as the browser boundary is required
    if (!(options?.body instanceof FormData)) {
      if (!headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    const response = await fetch(`${API_URL}${cleanEndpoint}`, {
      ...options,
      headers,
      credentials: 'include',
    });

    let responseData: any;
    try {
      responseData = await response.json();
    } catch {
      responseData = null;
    }

    if (!response.ok) {
      // If 401 Unauthorized / Token Expired, attempt automatic background token refresh
      if (response.status === 401 && !isRetry && !cleanEndpoint.startsWith('/auth/')) {
        const refresh = this.getRefreshToken();
        if (refresh && !this.isRefreshing) {
          this.isRefreshing = true;
          try {
            const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refreshToken: refresh }),
              credentials: 'include',
            });
            const refreshData = await refreshRes.json();
            if (refreshRes.ok && refreshData?.data?.accessToken) {
              const newAccess = refreshData.data.accessToken;
              this.setAccessToken(newAccess);
              if (refreshData.data.refreshToken) {
                this.setRefreshToken(refreshData.data.refreshToken);
              }
              this.isRefreshing = false;
              // Retry the original failed request
              return this.request<T>(endpoint, options, true);
            }
          } catch {
            // refresh failed, notify UI for in-place re-auth
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('cs:session-expired'));
            }
          } finally {
            this.isRefreshing = false;
          }
        } else if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cs:session-expired'));
        }
      }

      const errorMessage =
        responseData?.error?.message ||
        responseData?.message ||
        `Request failed with status ${response.status}`;
      const errorCode = responseData?.error?.code || responseData?.code || 'API_ERROR';
      const errorDetails = responseData?.error?.details || responseData?.details;

      throw new ApiError(response.status, errorMessage, errorCode, errorDetails);
    }

    // If server wraps response with standard ApiResponse { success: true, data: ... }
    if (responseData && typeof responseData === 'object' && 'data' in responseData) {
      // If there is meta (e.g. pagination), preserve it
      if ('meta' in responseData) {
        if (Array.isArray(responseData.data)) {
          return {
            documents: responseData.data,
            items: responseData.data,
            data: responseData.data,
            pagination: responseData.meta,
            _raw: responseData,
          } as T;
        }
        return {
          ...responseData.data,
          pagination: responseData.meta,
          _raw: responseData,
        } as T;
      }
      return responseData.data as T;
    }

    return responseData as T;
  }

  get<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  post<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  put<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  patch<T>(endpoint: string, data?: unknown, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data instanceof FormData ? data : JSON.stringify(data),
    });
  }

  delete<T>(endpoint: string, options?: RequestInit): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }

  async downloadBlob(
    endpoint: string,
    fallbackFilename: string,
    isRetry = false
  ): Promise<void> {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const headers: Record<string, string> = {};
    const token = this.getAccessToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}${cleanEndpoint}`, {
      method: 'GET',
      headers,
      credentials: 'include',
    });

    if (response.status === 401 && !isRetry) {
      const refresh = this.getRefreshToken();
      if (refresh && !this.isRefreshing) {
        this.isRefreshing = true;
        try {
          const refreshRes = await fetch(`${API_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken: refresh }),
            credentials: 'include',
          });
          const refreshData = await refreshRes.json().catch(() => null);
          if (refreshRes.ok && refreshData?.data?.accessToken) {
            this.setAccessToken(refreshData.data.accessToken);
            if (refreshData.data.refreshToken) {
              this.setRefreshToken(refreshData.data.refreshToken);
            }
            this.isRefreshing = false;
            return this.downloadBlob(endpoint, fallbackFilename, true);
          }
        } catch {
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('cs:session-expired'));
          }
        } finally {
          this.isRefreshing = false;
        }
      }
    }

    if (!response.ok) {
      const errBody = await response.json().catch(() => null);
      const message =
        errBody?.error?.message ||
        errBody?.message ||
        `Download failed with status ${response.status}`;
      const code = errBody?.error?.code || errBody?.code || 'DOWNLOAD_FAILED';
      throw new ApiError(response.status, message, code, errBody?.error?.details);
    }

    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition');
    const filenameMatch = disposition?.match(/filename="?([^";]+)"?/i);
    const filename = filenameMatch?.[1] || fallbackFilename;

    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }

  upload<T>(
    endpoint: string,
    formData: FormData,
    onProgress?: (progress: number) => void
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_URL}${cleanEndpoint}`);
      xhr.withCredentials = true;

      const token = this.getAccessToken();
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable && onProgress) {
          const percentCompleted = Math.round((event.loaded * 100) / event.total);
          onProgress(percentCompleted);
        }
      });

      xhr.addEventListener('load', () => {
        let parsed: any;
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = null;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          if (parsed && typeof parsed === 'object' && 'data' in parsed) {
            resolve(parsed.data as T);
          } else {
            resolve(parsed as T);
          }
        } else {
          const errorMessage =
            parsed?.error?.message || parsed?.message || `Upload failed with status ${xhr.status}`;
          const errorCode = parsed?.error?.code || parsed?.code || 'UPLOAD_FAILED';
          reject(new ApiError(xhr.status, errorMessage, errorCode, parsed?.error?.details));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new ApiError(0, 'Network error during file upload', 'NETWORK_ERROR'));
      });

      xhr.addEventListener('abort', () => {
        reject(new ApiError(0, 'Upload request was aborted', 'ABORTED'));
      });

      xhr.send(formData);
    });
  }
}

export const apiClient = new ApiClient();
