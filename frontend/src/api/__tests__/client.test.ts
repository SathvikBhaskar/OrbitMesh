import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, setAccessToken } from '../client';

afterEach(() => {
  setAccessToken(null);
  vi.unstubAllGlobals();
});

describe('API client session handling', () => {
  it('uses the same-origin proxy and restores a session for auth/me', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ accessToken: 'refreshed' }))
      .mockResolvedValueOnce(Response.json({ role: 'ADMIN' }));
    vi.stubGlobal('fetch', fetcher);

    await expect(api.get('/auth/me')).resolves.toEqual({ role: 'ADMIN' });
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
    expect(fetcher.mock.calls.at(-1)?.[1].headers.get('Authorization')).toBe('Bearer refreshed');
  });

  it('does not recursively refresh a rejected login', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ error: 'Invalid credentials' }, { status: 401 }));
    vi.stubGlobal('fetch', fetcher);
    await expect(api.post('/auth/login', {})).rejects.toThrow('Invalid credentials');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('shares one refresh across simultaneous rejected requests', async () => {
    setAccessToken('expired');
    let resolveRefresh!: (value: Response) => void;
    const refreshResponse = new Promise<Response>(resolve => { resolveRefresh = resolve; });
    const fetcher = vi.fn((path: string, options: RequestInit) => {
      if (path === '/api/auth/refresh') return refreshResponse;
      return Promise.resolve(new Headers(options.headers).get('Authorization') === 'Bearer valid'
        ? Response.json([])
        : new Response(null, { status: 401 }));
    });
    vi.stubGlobal('fetch', fetcher);
    const pending = Promise.all([api.get('/satellites'), api.get('/ground-stations')]);
    await vi.waitFor(() => expect(fetcher.mock.calls.filter(([path]) => path === '/api/auth/refresh')).toHaveLength(1));
    resolveRefresh(Response.json({ accessToken: 'valid' }));
    await expect(pending).resolves.toEqual([[], []]);
    expect(fetcher.mock.calls.filter(([path]) => path === '/api/auth/refresh')).toHaveLength(1);
  });
});
