# Secret Admirer: build spec

A halal way to tell someone you already know that you would like to marry them. Names are revealed only when it is mutual. If it is not mutual, nobody ever knows.

Built for the BuildGood Ramadan Global Buildathon (7 to 13 December 2026), Moonshot track. The Ramadan moment: iftar gatherings (bukber) bring old classmates, colleagues and masjid friends back together; many meet again someone they have hoped for, with no halal, dignified way to say "I am serious" without fear of rejection or crossing boundaries. Eid brings "when are you getting married?", and Syawal is wedding season.

## Architecture

- Frontend: React + Vite + TypeScript in `src/`, built to `dist/`.
- Backend: one Cloudflare Worker written in **Rust** (workers-rs) in `worker/`. It only handles `/api/*`; everything else is served from static assets (`dist/`) with SPA fallback.
- Database: Cloudflare D1, binding `DB`. Migrations in `migrations/` (`wrangler d1 migrations`).
- Phone verification: WhatsApp reverse OTP. The user sends a code `SA-XXXXXX` from their own WhatsApp to the public number 628971435924. An existing courier service reads the inbox and POSTs to `/api/internal/wa-inbound`. **The sender's number becomes the user's identity** (the user never types their own phone, so it cannot be spoofed).
- The app NEVER sends WhatsApp messages to people who did not message first. Invites are links the user shares themselves, ideally through a trusted intermediary (perantara).

## Data model (D1 / SQLite)

```sql
users(id TEXT PRIMARY KEY, phone TEXT UNIQUE NOT NULL, name TEXT, gender TEXT CHECK (gender IN ('ikhwan','akhwat')), is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)
sessions(token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)
verifications(pending_id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','verified','consumed')), user_id TEXT, created_at TEXT NOT NULL, expires_at TEXT NOT NULL)
niat(id TEXT PRIMARY KEY, from_user TEXT NOT NULL, to_phone TEXT NOT NULL, label TEXT, status TEXT NOT NULL CHECK (status IN ('active','matched')), invite_token TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL, UNIQUE(from_user, to_phone))
matches(id TEXT PRIMARY KEY, user_a TEXT NOT NULL, user_b TEXT NOT NULL, created_at TEXT NOT NULL)
blocks(user_id TEXT NOT NULL, blocked_phone TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(user_id, blocked_phone))
```

Times are ISO 8601 UTC strings. IDs and tokens are random (at least 128 bits, URL-safe). Session tokens are stored only as SHA-256 hashes.

## Phone normalization

Digits only. Leading `0` becomes `62`. A leading `8` (Indonesian mobile without prefix) becomes `628`. Strip `+`. WhatsApp JIDs like `6281234567890@s.whatsapp.net` or `...:12@s.whatsapp.net` reduce to the digits before `:`/`@`. Valid length after normalization: 8 to 15 digits, else 400 `invalid_phone`.

## Rules

1. A user can hold at most **3 active** niat (status `active`). Matched ones do not count.
2. Adding a niat to your own phone is rejected (`self`).
3. Mutual detection on insert: when A adds B's phone, look for an `active` niat from the user whose phone is B's, pointing to A's phone. If found AND both users have a gender set AND genders differ AND neither has blocked the other's phone: create a `matches` row, set both niat to `matched`, return `matched: true`.
4. If genders are missing or equal, or a block exists: store the niat silently, no match, no error that leaks anything.
5. Nothing in any response ever tells a user that someone saved their number, unless it is a mutual match. No counts, no hints.
6. Withdrawing (DELETE) an active niat removes it. Matched niat cannot be deleted.
7. Blocking a phone: future matches with that phone never happen. It does not reveal anything.
8. The profile (name, gender) must be set before adding a niat (400 `profile_required`).

## API

All JSON. Authenticated routes use `Authorization: Bearer <token>`; missing/invalid gives 401 `unauthorized`. Errors: `{ "error": "<code>" }`.

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| POST | `/api/auth/start` | no | none | `{ pendingId, code: "SA-XXXXXX", waNumber: "628971435924", waLink: "https://wa.me/628971435924?text=SA-XXXXXX", expiresAt }` (code: 6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, expires in 15 min) |
| GET | `/api/auth/status?pendingId=` | no | | `{ status: "pending" }`, or once verified `{ status: "verified", token, needsProfile }` (issues a new 30-day session, then marks the verification `consumed`; a second poll returns `{ status: "consumed" }`), or `{ status: "expired" }` |
| POST | `/api/internal/wa-inbound` | header `x-internal-secret` = env secret `WA_INTERNAL_SECRET` (constant-time compare; 401 otherwise) | `{ senderWa, text }` | `{ result, reply }`. `result` is `verified`, `unknown_code`, `expired` or `already_used`. `reply` is the WhatsApp reply text in Indonesian (see Replies). On `verified`: find or create the user by sender phone, link it to the verification. |
| POST | `/api/demo/start` | no | none | Creates a fresh pair of demo users (`is_demo = 1`): `{ personas: [{ token, name: "Ahmad", gender: "ikhwan", phone }, { token, name: "Aisyah", gender: "akhwat", phone }] }`. Demo phones: `6200` + 9 random digits (not a real range). Rate limit: 20 per IP per hour (429 `rate_limited`). |
| GET | `/api/me` | yes | | `{ user: { id, phone, name, gender, isDemo }, niat: [{ id, toPhone, label, status, inviteToken, createdAt }], matches: [{ id, otherName, otherPhone, createdAt }], limits: { maxActive: 3, active } }` |
| PUT | `/api/me` | yes | `{ name, gender }` | updated `user`. name 1 to 40 chars trimmed; gender `ikhwan`/`akhwat`. |
| POST | `/api/niat` | yes | `{ phone, label? }` (label max 40 chars, private note for the owner) | `{ niat, matched: false }` or `{ niat, matched: true, match: { id, otherName, otherPhone, createdAt } }`. Errors: `invalid_phone`, `self`, `limit_reached`, `duplicate`, `profile_required`. |
| DELETE | `/api/niat/:id` | yes | | `{ ok: true }`; 404 if not yours; 409 `matched` if matched. |
| POST | `/api/block` | yes | `{ phone }` | `{ ok: true }` |
| GET | `/api/invite/:token` | no | | `{ valid: true }` or `{ valid: false }`. Reveals nothing about the sender. |
| POST | `/api/auth/logout` | yes | | `{ ok: true }` (deletes the session) |

## Replies (WhatsApp, Indonesian, returned in `reply`)

- verified: `Alhamdulillah, nomor kamu sudah terverifikasi di Secret Admirer. Balik lagi ke aplikasi untuk lanjut, ya.`
- unknown_code: `Kodenya tidak cocok. Salin kode terbaru dari aplikasi Secret Admirer (format SA-XXXXXX), lalu kirim lagi.`
- expired: `Kode ini sudah kedaluwarsa. Minta kode baru di aplikasi Secret Admirer, lalu kirim lagi.`
- already_used: `Kode ini sudah dipakai. Kalau kamu belum masuk, minta kode baru di aplikasi Secret Admirer.`

(Copy is a draft; it will pass the Indonesian voice gate before launch. Keep the strings in one place in the Rust code.)

## Config

`wrangler.jsonc` at repo root (owned by the frontend side; the worker side must work with it):

```jsonc
{
  "name": "secret-admirer",
  "main": "worker/build/worker/shim.mjs",
  "compatibility_date": "2026-12-03",
  "build": { "command": "cd worker && worker-build --release" },
  "assets": { "directory": "./dist", "binding": "ASSETS", "not_found_handling": "single-page-application", "run_worker_first": ["/api/*"] },
  "d1_databases": [{ "binding": "DB", "database_name": "secret-admirer", "database_id": "<filled after wrangler d1 create>", "migrations_dir": "migrations" }],
  "observability": { "enabled": true }
}
```

Secret: `WA_INTERNAL_SECRET` (set with `wrangler secret put`, and `.dev.vars` locally, never committed).

## Backend notes

Decisions the spec left open (implemented in `worker/`):

- Extra table `rate_limits(key, window, count)` (in `migrations/0001_init.sql`) backs the demo limit: key is a hash of `CF-Connecting-IP`, window is the UTC hour. The 21st call in an hour gets 429 `rate_limited`.
- Extra status codes and error codes: `limit_reached` and `profile_required`, `invalid_phone`, `self`, `invalid_name`, `invalid_gender`, `invalid_label`, `invalid_body` are 400; `duplicate` is 409; unknown route 404 `not_found`; wrong method 405 `method_not_allowed`.
- Validation order for `POST /api/niat`: `profile_required`, `invalid_phone`, `invalid_label`, `self`, `duplicate`, `limit_reached`. The limit check and insert are one atomic SQL statement.
- Phone normalization also strips a leading `00` (international prefix) before applying the `0` and `8` rules.
- `wa-inbound` finds the code anywhere in `text` (case-insensitive, `SA-` plus 6 alphabet chars). No code in the text gives `unknown_code`. An invalid `senderWa` gives 400 `invalid_phone`. An empty or unset `WA_INTERNAL_SECRET` never authenticates.
- `auth/status` for an unknown `pendingId` returns `{ status: "expired" }`. A `verified` verification can still be claimed after its 15 minutes (the sender already proved the number); the claim is atomic, so only one poll gets the token.
- `GET /api/invite/:token` is `valid: true` only while the niat is `active` (a matched or withdrawn niat gives `false`).
- Blocking does not withdraw existing niat; it only prevents future matches.
- IDs are 128-bit hex, session tokens 256-bit hex, from Web Crypto `getRandomValues`. Session tokens are stored as SHA-256 hex.
- `GET /api/me` returns `niat` ordered by creation time, including `matched` ones.

## v2: moderated taaruf room, no reveal (decided 8 Dec 2026)

The app must never tell a user WHICH of their saved numbers matched (khalwat concern: knowing who leads to private chatting outside). A mutual match creates a **taaruf room** inside the app. Identities stay anonymous inside the room: the two people appear only as "Ikhwan" and "Akhwat". Human staff (moderator, pembimbing) read everything and must be present before anyone can chat.

### No-leak rules (replace earlier behaviour)

1. `POST /api/niat` never says whether it matched. Response is always `{ niat }` (no `matched`, no `match`).
2. `GET /api/me`: `niat` entries have no `status` field; drop `matches`. `limits.active` counts every non-withdrawn niat (active or matched), so it does not change when a match happens.
3. `DELETE /api/niat/:id` works for active and matched niat alike and always returns `{ ok: true }` (matched ones become `withdrawn` and disappear from the list; the room is unaffected). Add `'withdrawn'` to the niat status check (migration 0002 must rebuild the table or relax the CHECK; SQLite cannot alter a CHECK in place).
4. `GET /api/invite/:token` is `valid: true` while the niat is not withdrawn (active or matched).
5. A room is invisible to its two members until at least one staff member has joined it. Before that, `GET /api/me` shows nothing new.

### Data (migration 0002)

```sql
ALTER TABLE users ADD COLUMN staff_role TEXT;           -- NULL | 'moderator' | 'pembimbing'
ALTER TABLE users ADD COLUMN demo_group TEXT;           -- demo batch id; NULL for real users
rooms(id TEXT PRIMARY KEY, match_id TEXT UNIQUE NOT NULL, status TEXT NOT NULL CHECK (status IN ('waiting','open','closed')), is_demo INTEGER NOT NULL DEFAULT 0, demo_group TEXT, created_at TEXT NOT NULL, opened_at TEXT, closed_at TEXT, closed_reason TEXT)
room_members(room_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('ikhwan','akhwat','moderator','pembimbing')), accepted_rules_at TEXT, joined_at TEXT NOT NULL, PRIMARY KEY (room_id, user_id))
messages(id TEXT PRIMARY KEY, room_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('chat','warning','system')), body TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)
```

On a mutual match (same rule as before: genders differ, no block): insert `matches`, set both niat `matched`, insert a `rooms` row (`waiting`; copy `is_demo`/`demo_group` from the users) and two `room_members` rows with role = each user's gender.

Staff are real users with `staff_role` set (by hand with SQL for now). **Isolation:** demo staff (`demo_group` not NULL) only ever see rooms with the same `demo_group`; real staff only see rooms with `is_demo = 0`.

### Member API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/me` | adds `user.staffRole` and `rooms: [{ id, status, myRole, rulesAccepted, lastMessageAt }]` for rooms the user is a member of AND that some staff has joined (status `open` or `closed`). |
| GET | `/api/rooms/:id` | member or staff of the room only (else 404). `{ room: { id, status, closedReason }, me: { role, rulesAccepted }, participants: [{ role, label }], messages: [{ id, role, label, kind, body, mine, createdAt }] }`. Labels for members: `"Ikhwan"`, `"Akhwat"`; staff label = `"<Moderator|Pembimbing> · <name>"`. Members never receive names or phones of the other member. Hidden messages come back with `body: ""` and `hidden: true`. Last 300 messages, oldest first. A member of a room that no staff has joined gets 404. |
| POST | `/api/rooms/:id/accept` | member accepts the adab rules; sets `accepted_rules_at`. |
| POST | `/api/rooms/:id/messages` | `{ body }` 1 to 1000 chars trimmed. Members: room must be `open` and the member must have accepted the rules (400 `rules_required`, 409 `room_not_open`). Staff of the room may always post while not closed. Returns the message. |

### Staff API (requires `staff_role`; 403 `forbidden` otherwise)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/staff/rooms` | rooms visible to this staff (isolation above), waiting first then by last activity: `[{ id, status, createdAt, openedAt, members: [{ role, name, phone }], staff: [{ role, name }], messageCount, lastMessageAt }]`. Staff DO see real names and phones. |
| POST | `/api/staff/rooms/:id/join` | `{ role: 'moderator'|'pembimbing' }` (default the user's staff_role). Adds a room_members row; if the room was `waiting` it becomes `open` and a `system` message "room opened" is added. Idempotent. |
| GET | `/api/rooms/:id` | same endpoint as members, but staff additionally get `participants[].name` and `phone` for the two members. |
| POST | `/api/staff/rooms/:id/warn` | `{ body }` → a `warning` message from this staff. |
| POST | `/api/staff/messages/:id/hide` | sets `hidden = 1`. |
| POST | `/api/staff/rooms/:id/close` | `{ reason? }` → `closed`, `system` message. No more messages after closing. |

### Demo

`POST /api/demo/start` returns three personas sharing one fresh `demo_group`: Ahmad (ikhwan), Aisyah (akhwat), and "Moderator Demo" (`staff_role = 'moderator'`, gender NULL, phone `6200` + 9 digits). The demo moderator sees only that group's rooms.

### Backend notes (v2)

- `POST /api/rooms/:id/messages` and `/warn` return the message object itself (`{ id, role, label, kind, body, hidden, mine, createdAt }`). `join` returns `{ ok, room: { id, status } }`; `accept`, `close`, `hide` return `{ ok: true }`. `GET /api/staff/rooms` returns `{ rooms: [...] }`.
- A staff user passing isolation may `GET /api/rooms/:id` without joining; posting and warning require having joined (403 `forbidden` otherwise). Out-of-isolation rooms are 404 for staff.
- Staff see hidden message bodies (with `hidden: true`); members get `body: ""`.
- Room `participants` for members: the two members plus joined staff, labels only. System messages have label `Sistem`.
- Deleting an active niat removes the row; deleting a matched one sets `withdrawn`. A withdrawn number can be re-added (the withdrawn row is dropped first); it creates no new room.
- Migration 0002 does not backfill rooms for v1 matches; `matches` rows from v1 have no room.
- Extra codes: `invalid_role`, `invalid_reason` (400).

### v2.1 additions (10 Dec 2026)

- `GET /api/me` adds `savedBy` (int): other users with an active/matched niat to my phone, excluding savers I blocked. Real users count real savers only; demo users count only their own `demo_group`.
- `GET /api/proof` (public, `Cache-Control: public, max-age=300`): `{ tln: { couples, sessions, members, facilitators, live }, sa: { saves, members, rooms } }`. `tln` comes from TLN `get_landing_stats_v2` (Cache API, 1 h, 3 s timeout); on failure or a failed sanity check it falls back to a snapshot with `live: false`. `sa` counts real (non-demo) data only.
- Timing mask: `POST /api/niat` sleeps a random 150 to 450 ms before every success response, so latency does not reveal a match. Bodies unchanged.
- Moderator alert: `GET /api/internal/waiting-rooms` (header `x-internal-secret`) returns the ids of real (non-demo) rooms no moderator has joined. The WhatsApp courier polls it and messages the moderator. The alert carries no names, phones or ids. Replaces the earlier Telegram alert.
