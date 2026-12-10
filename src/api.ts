// Thin client for the Worker API (see SPEC.md, v2). The session token lives in localStorage.

export type Gender = 'ikhwan' | 'akhwat'
export type StaffRole = 'moderator' | 'pembimbing'
export type RoomRole = Gender | StaffRole
export type User = {
  id: string
  phone: string
  name: string | null
  gender: Gender | null
  isDemo: boolean
  staffRole: StaffRole | null
}
export type Niat = { id: string; toPhone: string; label: string | null; inviteToken: string; createdAt: string }
export type RoomSummary = {
  id: string
  status: 'waiting' | 'open' | 'closed'
  myRole: RoomRole
  rulesAccepted: boolean
  lastMessageAt: string | null
}
export type Me = {
  user: User
  niat: Niat[]
  rooms: RoomSummary[]
  limits: { maxActive: number; active: number }
  /** How many other people saved my number. Never who. */
  savedBy: number
}
export type Proof = {
  tln: { couples: number; sessions: number; members: number; facilitators: number; live: boolean }
  sa: { saves: number; members: number; rooms: number }
}
export type Persona = { token: string; name: string; gender: Gender | null; phone: string; staffRole?: StaffRole | null }
export type Participant = { role: RoomRole; label: string; name?: string; phone?: string }
export type Message = {
  id: string
  role: RoomRole
  label: string
  kind: 'chat' | 'warning' | 'system'
  body: string
  hidden?: boolean
  mine: boolean
  createdAt: string
}
export type RoomDetail = {
  room: { id: string; status: 'waiting' | 'open' | 'closed'; closedReason: string | null }
  me: { role: RoomRole | null; rulesAccepted: boolean }
  participants: Participant[]
  messages: Message[]
}
export type StaffRoom = {
  id: string
  status: 'waiting' | 'open' | 'closed'
  createdAt: string
  openedAt: string | null
  members: { role: Gender; name: string | null; phone: string }[]
  staff: { role: StaffRole; name: string | null }[]
  messageCount: number
  lastMessageAt: string | null
}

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

const enc = encodeURIComponent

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
      `/api/auth/status?pendingId=${enc(pendingId)}`,
      undefined,
      false,
    ),
  startDemo: () => call<{ personas: Persona[] }>('POST', '/api/demo/start', undefined, false),
  me: () => call<Me>('GET', '/api/me'),
  proof: () => call<Proof>('GET', '/api/proof', undefined, false),
  saveProfile: (name: string, gender: Gender) => call<User>('PUT', '/api/me', { name, gender }),
  addNiat: (phone: string, label: string) => call<{ niat: Niat }>('POST', '/api/niat', { phone, label: label || undefined }),
  removeNiat: (id: string) => call<{ ok: true }>('DELETE', `/api/niat/${enc(id)}`),
  block: (phone: string) => call<{ ok: true }>('POST', '/api/block', { phone }),
  invite: (token: string) => call<{ valid: boolean }>('GET', `/api/invite/${enc(token)}`, undefined, false),
  logout: () => call<{ ok: true }>('POST', '/api/auth/logout'),

  room: (id: string) => call<RoomDetail>('GET', `/api/rooms/${enc(id)}`),
  acceptRules: (id: string) => call<{ ok: true }>('POST', `/api/rooms/${enc(id)}/accept`),
  post: (id: string, body: string) => call<Message>('POST', `/api/rooms/${enc(id)}/messages`, { body }),

  staffRooms: () => call<StaffRoom[] | { rooms: StaffRoom[] }>('GET', '/api/staff/rooms'),
  join: (id: string, role: StaffRole) => call<{ ok: true }>('POST', `/api/staff/rooms/${enc(id)}/join`, { role }),
  warn: (id: string, body: string) => call<Message>('POST', `/api/staff/rooms/${enc(id)}/warn`, { body }),
  hide: (messageId: string) => call<{ ok: true }>('POST', `/api/staff/messages/${enc(messageId)}/hide`),
  close: (id: string, reason: string) =>
    call<{ ok: true }>('POST', `/api/staff/rooms/${enc(id)}/close`, { reason: reason || undefined }),
}
