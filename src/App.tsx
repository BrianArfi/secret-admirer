import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  api,
  ApiError,
  session,
  type Gender,
  type Me,
  type Message,
  type Persona,
  type RoomDetail,
  type StaffRole,
  type StaffRoom,
} from './api'
import { detectLang, STRINGS, type Lang, type Strings } from './i18n'

type Route =
  | { name: 'landing' }
  | { name: 'verify' }
  | { name: 'profile' }
  | { name: 'home' }
  | { name: 'staff' }
  | { name: 'room'; id: string }
  | { name: 'invite'; token: string }

function parseHash(hash: string): Route {
  const m = hash.match(/^#\/(room|i)\/([\w-]+)$/)
  if (m) return m[1] === 'room' ? { name: 'room', id: m[2] } : { name: 'invite', token: m[2] }
  if (hash === '#/verify') return { name: 'verify' }
  if (hash === '#/profile') return { name: 'profile' }
  if (hash === '#/home') return { name: 'home' }
  if (hash === '#/staff') return { name: 'staff' }
  return { name: 'landing' }
}

const go = (path: string) => {
  location.hash = path
}

function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

/** Runs `fn` now and then every `ms` while mounted (and restarts when `fn` changes). */
function usePoll(fn: () => Promise<void>, ms: number) {
  useEffect(() => {
    let alive = true
    let timer: number | undefined
    const tick = async () => {
      try {
        await fn()
      } catch {
        // transient errors: try again on the next tick
      }
      if (alive) timer = window.setTimeout(tick, ms)
    }
    void tick()
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [fn, ms])
}

const fmtPhone = (p: string) => `+${p}`
const fmtTime = (iso: string, locale: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

export default function App() {
  const route = useRoute()
  const [lang, setLangState] = useState<Lang>(detectLang)
  const t = STRINGS[lang]
  const [me, setMe] = useState<Me | null>(null)
  const [demo, setDemo] = useState<Persona[] | null>(() => session.demo)

  const setLang = (l: Lang) => {
    localStorage.setItem('sa:lang', l)
    setLangState(l)
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const refresh = useCallback(async () => {
    if (!session.token) return null
    try {
      const data = await api.me()
      setMe(data)
      return data
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        session.set(null)
        setMe(null)
      }
      return null
    }
  }, [])

  // first load: the session token may be left over from an earlier visit
  useEffect(() => {
    let alive = true
    if (session.token) {
      api
        .me()
        .then((data) => alive && setMe(data))
        .catch((e) => {
          if (e instanceof ApiError && e.status === 401) session.set(null)
        })
    }
    return () => {
      alive = false
    }
  }, [])

  const signOut = async () => {
    try {
      await api.logout()
    } catch {
      // the session may already be gone; sign out locally either way
    }
    session.set(null)
    session.setDemo(null)
    setDemo(null)
    setMe(null)
    go('/')
  }

  const startDemo = async () => {
    const { personas } = await api.startDemo()
    session.setDemo(personas)
    setDemo(personas)
    const first = personas.find((p) => p.gender === 'ikhwan') ?? personas[0]
    session.set(first.token)
    await refresh()
    go('/home')
  }

  const switchTo = async (p: Persona) => {
    session.set(p.token)
    const data = await refresh()
    go(data?.user.staffRole ? '/staff' : '/home')
  }

  // keyed by account too, so switching demo personas never carries form state across
  const viewKey = `${me?.user.id ?? 'anon'}-${route.name === 'room' ? `room-${route.id}` : route.name}`

  return (
    <div className="shell">
      <header className="header">
        <a href={me ? (me.user.staffRole ? '#/staff' : '#/home') : '#/'} className="brand">
          <Seal />
          <span>{t.brand}</span>
        </a>
        <button
          type="button"
          className="chip"
          onClick={() => setLang(lang === 'id' ? 'en' : 'id')}
          aria-label={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
        >
          {lang === 'id' ? 'EN' : 'ID'}
        </button>
      </header>

      {demo && me?.user.isDemo && (
        <div className="demo-bar">
          <span>{t.demoAs}</span>
          <div className="persona-switch" role="group" aria-label={t.demoAs}>
            {demo.map((p) => (
              <button
                key={p.token}
                type="button"
                className={`chip${p.phone === me.user.phone ? ' is-on' : ''}`}
                aria-pressed={p.phone === me.user.phone}
                onClick={() => switchTo(p)}
              >
                {p.staffRole ? 'Moderator' : p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <main className="screen" key={viewKey}>
        {route.name === 'landing' && <Landing t={t} signedIn={Boolean(me)} onDemo={startDemo} />}
        {route.name === 'verify' && <Verify t={t} onSignedIn={refresh} />}
        {route.name === 'profile' && <Profile t={t} me={me} onSaved={refresh} />}
        {route.name === 'home' && <Home t={t} me={me} demo={demo} onChange={refresh} onSignOut={signOut} />}
        {route.name === 'staff' && <StaffConsole t={t} me={me} demo={demo} onSignOut={signOut} />}
        {route.name === 'room' && <RoomView t={t} me={me} id={route.id} />}
        {route.name === 'invite' && <InviteView t={t} token={route.token} />}
      </main>

      <footer className="footer">
        <p>{t.promise}</p>
      </footer>
    </div>
  )
}

function Landing({ t, signedIn, onDemo }: { t: Strings; signedIn: boolean; onDemo: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <section className="hero">
      <h1>{t.heroTitle}</h1>
      <p className="lead">{t.heroBody}</p>
      <p className="muted">{t.ramadan}</p>
      <ol className="steps">
        {t.steps.map((s, i) => (
          <li key={s}>
            <span className="step-num">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="stack">
        <a className="btn btn-primary" href={signedIn ? '#/home' : '#/verify'}>
          {t.start}
        </a>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setErr('')
            try {
              await onDemo()
            } catch {
              setErr(t.error)
            } finally {
              setBusy(false)
            }
          }}
        >
          {t.demo}
        </button>
        {err && <p className="error">{err}</p>}
      </div>
    </section>
  )
}

function Verify({ t, onSignedIn }: { t: Strings; onSignedIn: () => Promise<Me | null> }) {
  const [auth, setAuth] = useState<{ pendingId: string; code: string; waNumber: string; waLink: string } | null>(null)
  const [state, setState] = useState<'loading' | 'waiting' | 'expired' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    let timer: number | undefined
    api
      .startAuth()
      .then((a) => {
        if (!alive) return
        setAuth(a)
        setState('waiting')
        const poll = async () => {
          try {
            const s = await api.authStatus(a.pendingId)
            if (!alive) return
            if (s.status === 'verified' && s.token) {
              session.set(s.token)
              const me = await onSignedIn()
              if (me?.user.staffRole) go('/staff')
              else go(s.needsProfile || !me?.user.name ? '/profile' : '/home')
              return
            }
            if (s.status === 'expired' || s.status === 'consumed') {
              setState('expired')
              return
            }
          } catch {
            // transient network error: keep polling
          }
          timer = window.setTimeout(poll, 2500)
        }
        timer = window.setTimeout(poll, 2500)
      })
      .catch(() => alive && setState('error'))
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [attempt, onSignedIn])

  return (
    <section>
      <a href="#/" className="back">
        ← {t.back}
      </a>
      <h1>{t.verifyTitle}</h1>
      <p className="lead">{t.verifyBody}</p>
      {state === 'loading' && <p className="muted">{t.loading}</p>}
      {state === 'error' && <p className="error">{t.error}</p>}
      {auth && state !== 'loading' && (
        <div className="card code-card">
          <p className="code">{auth.code}</p>
          {state === 'waiting' ? (
            <>
              <a className="btn btn-primary" href={auth.waLink} target="_blank" rel="noreferrer">
                {t.verifySend}
              </a>
              <p className="muted small">{t.verifyManual(auth.waNumber)}</p>
              <p className="waiting">
                <span className="dot" aria-hidden="true" />
                {t.verifyWaiting}
              </p>
            </>
          ) : (
            <>
              <p className="error">{t.verifyExpired}</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setState('loading')
                  setAttempt((n) => n + 1)
                }}
              >
                {t.verifyRetry}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}

function Profile({ t, me, onSaved }: { t: Strings; me: Me | null; onSaved: () => Promise<Me | null> }) {
  const [name, setName] = useState(me?.user.name ?? '')
  const [gender, setGender] = useState<Gender | ''>(me?.user.gender ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  if (!session.token) return <Redirect to="/verify" />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !gender) return
    setBusy(true)
    setErr('')
    try {
      await api.saveProfile(name.trim(), gender)
      await onSaved()
      go('/home')
    } catch {
      setErr(t.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="form">
      <h1>{t.profileTitle}</h1>
      <label className="field">
        <span className="field-label">{t.profileName}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="name" required />
        <span className="field-hint">{t.profileNameHint}</span>
      </label>
      <fieldset className="field">
        <legend className="field-label">{t.profileGender}</legend>
        <div className="segmented">
          {(['ikhwan', 'akhwat'] as const).map((g) => (
            <label key={g} className={gender === g ? 'is-on' : ''}>
              <input type="radio" name="gender" value={g} checked={gender === g} onChange={() => setGender(g)} />
              <span>{t[g]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {err && <p className="error">{err}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy || !name.trim() || !gender}>
        {t.save}
      </button>
    </form>
  )
}

function DemoGuide({ t, demo }: { t: Strings; demo: Persona[] }) {
  const ikhwan = demo.find((p) => p.gender === 'ikhwan')
  const akhwat = demo.find((p) => p.gender === 'akhwat')
  if (!ikhwan || !akhwat) return null
  return (
    <div className="card demo-tip">
      <p className="section-title">{t.demoGuideTitle}</p>
      <ol>
        <li>{t.demoGuideSave(ikhwan.name, akhwat.name, akhwat.phone)}</li>
        <li>{t.demoGuideSave(akhwat.name, ikhwan.name, ikhwan.phone)}</li>
        <li>{t.demoGuideOpen}</li>
      </ol>
    </div>
  )
}

function Home({
  t,
  me,
  demo,
  onChange,
  onSignOut,
}: {
  t: Strings
  me: Me | null
  demo: Persona[] | null
  onChange: () => Promise<Me | null>
  onSignOut: () => Promise<void>
}) {
  const [phone, setPhone] = useState('')
  const [label, setLabel] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [blockPhone, setBlockPhone] = useState('')
  const [blockMsg, setBlockMsg] = useState('')
  const copyTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(copyTimer.current), [])

  // rooms appear when a guide opens them, so keep the home screen fresh
  const poll = useCallback(async () => {
    if (session.token) await onChange()
  }, [onChange])
  usePoll(poll, 8000)

  if (!session.token) return <Redirect to="/" />
  if (!me) return <p className="muted">{t.loading}</p>
  if (me.user.staffRole) return <Redirect to="/staff" />
  if (!me.user.name || !me.user.gender) return <Redirect to="/profile" />

  const full = me.limits.active >= me.limits.maxActive

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) return
    setBusy(true)
    setErr('')
    setSaved(false)
    try {
      await api.addNiat(phone.trim(), label.trim())
      setPhone('')
      setLabel('')
      setSaved(true)
      await onChange()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? (t.errors[e2.code] ?? t.error) : t.error)
    } finally {
      setBusy(false)
    }
  }

  const share = async (id: string, token: string) => {
    const text = t.inviteText(`${location.origin}/#/i/${token}`)
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch {
        // user cancelled the share sheet or it failed: fall back to copying
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800)
    } catch {
      window.prompt('', text)
    }
  }

  const remove = async (id: string) => {
    await api.removeNiat(id).catch(() => undefined)
    await onChange()
  }

  const block = async (e: FormEvent) => {
    e.preventDefault()
    if (!blockPhone.trim()) return
    try {
      await api.block(blockPhone.trim())
      setBlockPhone('')
      setBlockMsg(t.blockDone)
    } catch (e2) {
      setBlockMsg(e2 instanceof ApiError ? (t.errors[e2.code] ?? t.error) : t.error)
    }
  }

  return (
    <section>
      {me.rooms.length > 0 && (
        <div className="rooms">
          <h2 className="section-title">{t.roomsTitle}</h2>
          {me.rooms.map((r) => (
            <a key={r.id} href={`#/room/${r.id}`} className={`card room-card${r.status === 'closed' ? ' is-closed' : ''}`}>
              <span className="room-card-title">{r.status === 'closed' ? t.roomClosed : t.roomReady}</span>
              <span className="muted small">{t.enterRoom} →</span>
            </a>
          ))}
        </div>
      )}

      <div className="section-head">
        <h1>{t.homeTitle}</h1>
        <span className="pill">{t.count(me.limits.active, me.limits.maxActive)}</span>
      </div>

      {me.niat.length === 0 && <p className="muted">{t.empty}</p>}

      <ul className="niat-list">
        {me.niat.map((n) => (
          <li key={n.id} className="card niat">
            <div className="niat-main">
              <span className="niat-label">{n.label || fmtPhone(n.toPhone)}</span>
              {n.label && <span className="muted small">{fmtPhone(n.toPhone)}</span>}
            </div>
            <div className="niat-actions">
              <button type="button" className="link-btn" onClick={() => share(n.id, n.inviteToken)}>
                {copiedId === n.id ? t.copied : t.shareInvite}
              </button>
              <button type="button" className="link-btn danger" onClick={() => remove(n.id)}>
                {t.remove}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {me.niat.length > 0 && <p className="muted small tip">{t.inviteTip}</p>}

      {demo && <DemoGuide t={t} demo={demo} />}

      {full ? (
        <p className="muted">{t.limitReached}</p>
      ) : (
        <form onSubmit={add} className="form card">
          <label className="field">
            <span className="field-label">{t.phoneLabel}</span>
            <input
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value)
                setSaved(false)
              }}
              inputMode="tel"
              autoComplete="off"
              placeholder={t.phonePlaceholder}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">{t.noteLabel}</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder={t.notePlaceholder} />
            <span className="field-hint">{t.noteHint}</span>
          </label>
          {err && <p className="error">{err}</p>}
          {saved && <p className="ok-note">{t.savedNote}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy || !phone.trim()}>
            {t.saveSecretly}
          </button>
        </form>
      )}

      <details className="more">
        <summary>{t.blockTitle}</summary>
        <form onSubmit={block} className="form">
          <p className="muted small">{t.blockHint}</p>
          <input value={blockPhone} onChange={(e) => setBlockPhone(e.target.value)} inputMode="tel" placeholder={t.phonePlaceholder} />
          <button type="submit" className="btn btn-ghost">
            {t.blockTitle}
          </button>
          {blockMsg && <p className="muted small">{blockMsg}</p>}
        </form>
      </details>

      <button type="button" className="link-btn signout" onClick={onSignOut}>
        {t.logout}
      </button>
    </section>
  )
}

function StaffConsole({
  t,
  me,
  demo,
  onSignOut,
}: {
  t: Strings
  me: Me | null
  demo: Persona[] | null
  onSignOut: () => Promise<void>
}) {
  const [rooms, setRooms] = useState<StaffRoom[] | null>(null)
  const [err, setErr] = useState('')
  const isStaff = Boolean(me?.user.staffRole)

  const poll = useCallback(async () => {
    if (!isStaff) return
    const res = await api.staffRooms()
    setRooms(Array.isArray(res) ? res : res.rooms)
  }, [isStaff])
  usePoll(poll, 5000)

  if (!session.token) return <Redirect to="/" />
  if (!me) return <p className="muted">{t.loading}</p>
  if (!me.user.staffRole) return <Redirect to="/home" />

  const join = async (id: string, role: StaffRole) => {
    setErr('')
    try {
      await api.join(id, role)
      go(`/room/${id}`)
    } catch {
      setErr(t.error)
    }
  }

  const statusLabel = (s: StaffRoom['status']) =>
    s === 'waiting' ? t.staffWaiting : s === 'open' ? t.staffOpen : t.staffClosed

  return (
    <section>
      <h1>{t.staffTitle}</h1>
      {demo && <p className="card demo-tip">{t.demoStaffTip}</p>}
      {err && <p className="error">{err}</p>}
      {rooms === null && <p className="muted">{t.loading}</p>}
      {rooms?.length === 0 && <p className="muted">{t.staffEmpty}</p>}
      <ul className="niat-list">
        {rooms?.map((r) => (
          <li key={r.id} className="card staff-room">
            <div className="staff-room-head">
              <span className={`badge status-${r.status}`}>{statusLabel(r.status)}</span>
              <span className="muted small">{t.staffMessages(r.messageCount)}</span>
            </div>
            <ul className="people">
              {r.members.map((m) => (
                <li key={m.phone}>
                  <strong>{m.role === 'ikhwan' ? 'Ikhwan' : 'Akhwat'}:</strong> {m.name ?? '-'}{' '}
                  <span className="muted small">{fmtPhone(m.phone)}</span>
                </li>
              ))}
            </ul>
            {r.staff.length > 0 && (
              <p className="muted small">
                {r.staff.map((s) => `${s.role === 'moderator' ? t.moderator : t.pembimbing}: ${s.name ?? '-'}`).join(' · ')}
              </p>
            )}
            <div className="niat-actions">
              {r.status === 'waiting' ? (
                <>
                  <button type="button" className="link-btn" onClick={() => join(r.id, 'moderator')}>
                    {t.joinAs(t.moderator)}
                  </button>
                  <button type="button" className="link-btn" onClick={() => join(r.id, 'pembimbing')}>
                    {t.joinAs(t.pembimbing)}
                  </button>
                </>
              ) : (
                <a className="link-btn" href={`#/room/${r.id}`}>
                  {t.openRoom} →
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn signout" onClick={onSignOut}>
        {t.logout}
      </button>
    </section>
  )
}

function RoomView({ t, me, id }: { t: Strings; me: Me | null; id: string }) {
  const [detail, setDetail] = useState<RoomDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [text, setText] = useState('')
  const [asWarning, setAsWarning] = useState(false)
  const [err, setErr] = useState('')
  const [closing, setClosing] = useState(false)
  const [reason, setReason] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const lastCount = useRef(0)
  const isStaff = Boolean(me?.user.staffRole)

  const load = useCallback(async () => {
    try {
      const d = await api.room(id)
      setDetail(d)
      setMissing(false)
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setMissing(true)
      else throw e
    }
  }, [id])
  usePoll(load, 3000)

  // keep the newest message in view when new ones arrive
  const count = detail?.messages.length ?? 0
  useEffect(() => {
    if (count > lastCount.current) listRef.current?.lastElementChild?.scrollIntoView({ block: 'end' })
    lastCount.current = count
  }, [count])

  if (!session.token) return <Redirect to="/" />
  const back = isStaff ? '#/staff' : '#/home'

  if (missing) {
    return (
      <section>
        <a href={back} className="back">
          ← {t.back}
        </a>
        <p className="muted">{isStaff ? t.waitingStaff : t.room404}</p>
        {isStaff && (
          <div className="stack">
            <button type="button" className="btn btn-primary" onClick={() => api.join(id, 'moderator').then(load)}>
              {t.joinAs(t.moderator)}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => api.join(id, 'pembimbing').then(load)}>
              {t.joinAs(t.pembimbing)}
            </button>
          </div>
        )}
      </section>
    )
  }
  if (!detail) return <p className="muted">{t.loading}</p>

  const closed = detail.room.status === 'closed'
  const isMember = detail.me.role === 'ikhwan' || detail.me.role === 'akhwat'
  const mustAccept = isMember && !detail.me.rulesAccepted && !closed
  const staffJoined = isStaff && Boolean(detail.me.role)
  const canWrite = !closed && (staffJoined || (isMember && detail.room.status === 'open' && detail.me.rulesAccepted))

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setErr('')
    try {
      if (isStaff && asWarning) await api.warn(id, body)
      else await api.post(id, body)
      setText('')
      setAsWarning(false)
      await load()
    } catch (e2) {
      setErr(e2 instanceof ApiError ? (t.errors[e2.code] ?? t.error) : t.error)
    }
  }

  return (
    <section className="room">
      <a href={back} className="back">
        ← {t.back}
      </a>
      <h1>{t.roomTitle}</h1>
      <p className="muted">{t.roomIntro}</p>

      {isStaff && (
        <div className="card participants">
          {detail.participants.map((p) => (
            <p key={`${p.role}-${p.label}`}>
              <strong>{p.label}</strong>
              {(p.role === 'ikhwan' || p.role === 'akhwat') && p.name && <> · {p.name}</>}
              {(p.role === 'ikhwan' || p.role === 'akhwat') && p.phone && (
                <span className="muted small"> · {fmtPhone(p.phone)}</span>
              )}
            </p>
          ))}
        </div>
      )}

      {closed && <p className="banner">{t.closedBanner(detail.room.closedReason)}</p>}

      {mustAccept ? (
        <div className="card rules">
          <h2 className="section-title">{t.rulesTitle}</h2>
          <ol>
            {t.rules.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
          <button type="button" className="btn btn-primary" onClick={() => api.acceptRules(id).then(load)}>
            {t.agree}
          </button>
        </div>
      ) : (
        <>
          <details className="topics">
            <summary>{t.topicsTitle}</summary>
            <ul>
              {t.topics.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </details>

          <div className="messages" ref={listRef} aria-live="polite">
            {detail.messages.map((m) =>
              m.kind === 'system' ? (
                <p key={m.id} className="msg-system">
                  {/clos|tutup/i.test(m.body) ? t.sysClosed : t.sysOpened}
                </p>
              ) : (
                <MessageBubble key={m.id} t={t} m={m} canHide={isStaff} onHide={() => api.hide(m.id).then(load)} />
              ),
            )}
            {detail.room.status === 'waiting' && <p className="msg-system">{t.waitingStaff}</p>}
          </div>

          {isStaff && !staffJoined && !closed && (
            <div className="stack">
              <button type="button" className="btn btn-primary" onClick={() => api.join(id, 'moderator').then(load)}>
                {t.joinAs(t.moderator)}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => api.join(id, 'pembimbing').then(load)}>
                {t.joinAs(t.pembimbing)}
              </button>
            </div>
          )}

          {canWrite && (
            <form onSubmit={send} className="composer">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t.composerPlaceholder}
                rows={1}
                maxLength={1000}
              />
              {isStaff && (
                <label className="check">
                  <input type="checkbox" checked={asWarning} onChange={(e) => setAsWarning(e.target.checked)} />
                  <span>{t.asWarning}</span>
                </label>
              )}
              {err && <p className="error">{err}</p>}
              <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
                {t.send}
              </button>
            </form>
          )}
        </>
      )}

      {staffJoined && !closed && (
        <div className="close-room">
          {closing ? (
            <div className="stack">
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t.closeReason} maxLength={200} />
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await api.close(id, reason.trim())
                  setClosing(false)
                  await load()
                }}
              >
                {t.confirmClose}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setClosing(false)}>
                {t.cancel}
              </button>
            </div>
          ) : (
            <button type="button" className="link-btn danger" onClick={() => setClosing(true)}>
              {t.closeRoom}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

function MessageBubble({ t, m, canHide, onHide }: { t: Strings; m: Message; canHide: boolean; onHide: () => void }) {
  const staff = m.role === 'moderator' || m.role === 'pembimbing'
  const cls = ['msg', m.mine && 'mine', staff && 'staff', m.kind === 'warning' && 'warning'].filter(Boolean).join(' ')
  return (
    <div className={cls}>
      <span className="msg-meta">
        {m.mine ? t.you : m.label}
        {m.kind === 'warning' && <span className="tag">{t.warningTag}</span>}
        <span className="muted"> · {fmtTime(m.createdAt, t.locale)}</span>
      </span>
      {m.hidden && canHide ? (
        <span className="msg-body is-hidden">
          <span className="tag">{t.hiddenTag}</span> {m.body}
        </span>
      ) : (
        <span className={`msg-body${m.hidden ? ' is-hidden' : ''}`}>{m.hidden ? t.hiddenMsg : m.body}</span>
      )}
      {canHide && !m.hidden && !staff && (
        <button type="button" className="link-btn tiny" onClick={onHide}>
          {t.hide}
        </button>
      )}
    </div>
  )
}

function InviteView({ t, token }: { t: Strings; token: string }) {
  const [valid, setValid] = useState<boolean | null>(null)
  useEffect(() => {
    api
      .invite(token)
      .then((r) => setValid(r.valid))
      .catch(() => setValid(false))
  }, [token])
  if (valid === null) return <p className="muted">{t.loading}</p>
  if (!valid) return <p className="muted">{t.inviteInvalid}</p>
  return (
    <section className="hero invite">
      <div className="reveal">
        <Seal large />
        <h1>{t.inviteTitle}</h1>
      </div>
      <p className="lead">{t.inviteBody}</p>
      <a className="btn btn-primary" href={session.token ? '#/home' : '#/verify'}>
        {t.inviteCta}
      </a>
    </section>
  )
}

function Redirect({ to }: { to: string }) {
  useEffect(() => go(to), [to])
  return null
}

function Seal({ large = false }: { large?: boolean }) {
  const s = large ? 56 : 22
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true" className="seal">
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 6.5 12 12.5l8.5-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M12 18.2s-3.2-1.9-3.2-4a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 2.1-3.2 4-3.2 4Z"
        fill="currentColor"
      />
    </svg>
  )
}
