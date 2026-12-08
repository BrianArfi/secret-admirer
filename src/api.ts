// Thin client for the Worker API (see SPEC.md). The session token lives in localStorage.

export type Gender = 'ikhwan' | 'akhwat'
export type User = { id: string; phone: string; name: string | null; gender: Gender | null; isDemo: boolean }
export type Niat = {
  id: string
  toPhone: string
  label: string | null
  status: 'active' | 'matched'
  inviteToken: string
  createdAt: string
}
export type Match = { id: string; otherName: string; otherPhone: string; createdAt: string }
export type Me = { user: User; niat: Niat[]; matches: Match[]; limits: { maxActive: number; active: number } }
export type Persona = { token: string; name: string; gender: Gender; phone: string }

const TOKEN_KEY = 'sa:token'
const DEMO_KEY = 'sa:demo'

export class ApiError extends Error {
  code: string
  status: number
  constructor(code: string, status: number) {
    super(code)
    this.code = code
    this.status = status
  }
}

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY)
  },
  set(token: string | null) {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  },
  get demo(): Persona[] | null {
    try {
      const raw = localStorage.getItem(DEMO_KEY)
      return raw ? (JSON.parse(raw) as Persona[]) : null
    } catch {
      return null
    }
  },
  setDemo(personas: Persona[] | null) {
    if (personas) localStorage.setItem(DEMO_KEY, JSON.stringify(personas))
    else localStorage.removeItem(DEMO_KEY)
  },
}

async function call<T>(method: string, path: string, body?: unknown, auth = true): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = session.token
  if (auth && token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const data = (await res.json().catch(() => ({}))) as { error?: string }
  if (!res.ok) throw new ApiError(data.error ?? `http_${res.status}`, res.status)
  return data as T
}

export const api = {
  startAuth: () =>
    call<{ pendingId: string; code: string; waNumber: string; waLink: string; expiresAt: string }>(
      'POST',
      '/api/auth/start',
      undefined,
      false,
    ),
  authStatus: (pendingId: string) =>
    call<{ status: 'pending' | 'verified' | 'consumed' | 'expired'; token?: string; needsProfile?: boolean }>(
      'GET',
      `/api/auth/status?pendingId=${encodeURIComponent(pendingId)}`,
      undefined,
      false,
    ),
  startDemo: () => call<{ personas: Persona[] }>('POST', '/api/demo/start', undefined, false),
  me: () => call<Me>('GET', '/api/me'),
  saveProfile: (name: string, gender: Gender) => call<User>('PUT', '/api/me', { name, gender }),
  addNiat: (phone: string, label: string) =>
    call<{ niat: Niat; matched: boolean; match?: Match }>('POST', '/api/niat', { phone, label: label || undefined }),
  removeNiat: (id: string) => call<{ ok: true }>('DELETE', `/api/niat/${encodeURIComponent(id)}`),
  block: (phone: string) => call<{ ok: true }>('POST', '/api/block', { phone }),
  invite: (token: string) => call<{ valid: boolean }>('GET', `/api/invite/${encodeURIComponent(token)}`, undefined, false),
  logout: () => call<{ ok: true }>('POST', '/api/auth/logout'),
}
