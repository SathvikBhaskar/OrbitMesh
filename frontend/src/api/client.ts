const API_BASE_URL = '/api';

let accessToken: string | null = null;
let sessionGeneration = 0;

export const setAccessToken = (token: string | null) => {
  sessionGeneration++;
  accessToken = token;
};

let refreshInFlight: Promise<string | null> | null = null;
function refreshSession(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const generation = sessionGeneration;
      try {
        const response = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
        if (sessionGeneration !== generation) return accessToken; // Don't replace a newer sign-in.
        if (!response.ok) return (accessToken = null);
        const data = await response.json();
        if (sessionGeneration !== generation) return accessToken;
        return (accessToken = typeof data.accessToken === 'string' ? data.accessToken : null);
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
  const headers = new Headers(options.headers);
  const tokenAtStart = accessToken;
  if (tokenAtStart) headers.set('Authorization', `Bearer ${tokenAtStart}`);
  const request: RequestInit = { ...options, headers, credentials: 'include' };
  const response = await fetch(url, request);
  const sessionEndpoint = ['login', 'logout', 'refresh'].some(
    action => url === `${API_BASE_URL}/auth/${action}`,
  );
  if (response.status !== 401 || sessionEndpoint) return response;

  const refreshed = accessToken !== tokenAtStart ? accessToken : await refreshSession();
  if (!refreshed) return response;
  headers.set('Authorization', `Bearer ${refreshed}`);
  return fetch(url, request);
};

function parseApiError(response: Response, data: any): Error {
  let message = `HTTP error! status: ${response.status}`;
  let code: string | undefined;

  if (data) {
    if (typeof data.error === 'string') {
      message = data.error;
    } else if (data.error && typeof data.error === 'object') {
      message = data.error.message || data.error.code || message;
      code = data.error.code;
    } else if (typeof data.message === 'string') {
      message = data.message;
    } else if (typeof data.reason === 'string') {
      message = data.reason;
    }
  }

  const err: any = new Error(message);
  err.status = response.status;
  err.code = code || (data && data.code);
  err.response = { status: response.status, data };
  return err;
}

export const api = {
  get: async (endpoint: string) => {
    const response = await fetchWithAuth(`${API_BASE_URL}${endpoint}`);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw parseApiError(response, data);
    }
    return response.json();
  },
  
  post: async (endpoint: string, data?: any) => {
    const response = await fetchWithAuth(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) {
      const respData = await response.json().catch(() => ({}));
      throw parseApiError(response, respData);
    }
    return response.json();
  },

  patch: async (endpoint: string, data?: any) => {
    const response = await fetchWithAuth(`${API_BASE_URL}${endpoint}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) {
      const respData = await response.json().catch(() => ({}));
      throw parseApiError(response, respData);
    }
    return response.json();
  }
};
