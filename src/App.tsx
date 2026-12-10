import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  api,
  ApiError,
  session,
  type Gender,
  type Me,
  type Message,
  type Persona,
  type Proof,
  type RoomDetail,
  type StaffRole,
  type StaffRoom,
} from './api'
import { detectLang, fmtNum, fmtWa, REPO_URL, STRINGS, TLN_STORIES_URL, TLN_URL, type Lang, type Strings } from './i18n'
import { useInstall, type InstallState } from './pwa'
import { shareStatusCard } from './share'

type Route =
  | { name: 'landing' }
  | { name: 'verify' }
  | { name: 'profile' }
  | { name: 'home' }
  | { name: 'staff' }
  | { name: 'judges' }
  | { name: 'room'; id: string }
  | { name: 'invite'; token: string }

function parseHash(hash: string): Route {
  const m = hash.match(/^#\/(room|i)\/([\w-]+)$/)
  if (m) return m[1] === 'room' ? { name: 'room', id: m[2] } : { name: 'invite', token: m[2] }
  if (hash === '#/verify') return { name: 'verify' }
  if (hash === '#/profile') return { name: 'profile' }
  if (hash === '#/home') return { name: 'home' }
  if (hash === '#/staff') return { name: 'staff' }
  if (hash === '#/judges') return { name: 'judges' }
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

// Shown until /api/proof answers, and if it never does. Same numbers the Worker falls back to.
const PROOF_SNAPSHOT: Proof['tln'] = { couples: 252, sessions: 21269, members: 60569, facilitators: 17, live: false }
let proofCache: Proof | null = null

function useProof(): Proof['tln'] {
  const [tln, setTln] = useState<Proof['tln']>(proofCache?.tln ?? PROOF_SNAPSHOT)
  useEffect(() => {
    if (proofCache) return
    let alive = true
    api
      .proof()
      .then((p) => {
        proofCache = p
        if (alive) setTln(p.tln)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  return tln
}

const fmtPhone = (p: string) => `+${p}`
const fmtTime = (iso: string, locale: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

export default function App() {
  const route = useRoute()
  const [lang, setLangState] = useState<Lang>(detectLang)
  const t = STRINGS[lang]
  const [me, setMe] = useState<Me | null>(null)
  const [demo, setDemo] = useState<Persona[] | null>(() => session.demo)
  const install = useInstall()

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

  // keyed by account too, so switching sandbox personas never carries form state across
  const viewKey = `${me?.user.id ?? 'anon'}-${route.name === 'room' ? `room-${route.id}` : route.name}`
  const wide = route.name === 'landing'

  return (
    <div className={`shell${wide ? ' is-wide' : ''}`}>
      <header className="header">
        <a href={me ? (me.user.staffRole ? '#/staff' : '#/home') : '#/'} className="brand">
          <Seal />
          <span>{t.brand}</span>
        </a>
        <div className="header-actions">
          {install.state === 'prompt' && (
            <button type="button" className="chip chip-gold" onClick={install.install}>
              <IconDownload />
              {t.install}
            </button>
          )}
          <button
            type="button"
            className="chip"
            onClick={() => setLang(lang === 'id' ? 'en' : 'id')}
            aria-label={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
          >
            {lang === 'id' ? 'EN' : 'ID'}
          </button>
        </div>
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
        {route.name === 'landing' && <Landing t={t} signedIn={Boolean(me)} install={install} />}
        {route.name === 'judges' && <Judges t={t} onDemo={startDemo} />}
        {route.name === 'verify' && <Verify t={t} onSignedIn={refresh} />}
        {route.name === 'profile' && <Profile t={t} me={me} onSaved={refresh} />}
        {route.name === 'home' && (
          <Home t={t} me={me} demo={demo} install={install} onChange={refresh} onSignOut={signOut} />
        )}
        {route.name === 'staff' && <StaffConsole t={t} me={me} demo={demo} onSignOut={signOut} />}
        {route.name === 'room' && <RoomView t={t} me={me} id={route.id} />}
        {route.name === 'invite' && <InviteView t={t} token={route.token} />}
      </main>

      {!wide && (
        <footer className="footer">
          <p>{t.promise}</p>
        </footer>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- landing

function Landing({
  t,
  signedIn,
  install,
}: {
  t: Strings
  signedIn: boolean
  install: { state: InstallState; install: () => Promise<void> }
}) {
  const tln = useProof()
  const start = signedIn ? '#/home' : '#/verify'
  const cta = signedIn ? t.continue : t.start

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-copy">
          <p className="kicker rise" style={{ animationDelay: '0ms' }}>
            {t.kicker}
          </p>
          <h1 className="display rise" style={{ animationDelay: '60ms' }}>
            {t.heroTitle}
          </h1>
          <p className="lead rise" style={{ animationDelay: '120ms' }}>
            {t.heroBody}
          </p>
          <div className="cta-row rise" style={{ animationDelay: '180ms' }}>
            <a className="btn btn-primary btn-lg" href={start}>
              {cta}
            </a>
            {install.state === 'prompt' && (
              <button type="button" className="btn btn-ghost btn-lg" onClick={install.install}>
                <IconDownload />
                {t.installTitle}
              </button>
            )}
          </div>
          <p className="cta-note rise" style={{ animationDelay: '220ms' }}>
            <IconShield />
            <span>{t.ctaNote}</span>
          </p>
        </div>
        <LanternScene t={t} />
      </section>

      <a className="curious" href={start}>
        <span className="curious-icon" aria-hidden="true">
          <IconEye />
        </span>
        <span className="curious-text">
          <strong>{t.curiousTitle}</strong>
          <span>{t.curiousBody}</span>
        </span>
        <span className="curious-cta">{t.curiousCta} →</span>
      </a>

      <section className="proof" aria-labelledby="proof-title">
        <p className="eyebrow" id="proof-title">
          {t.proofKicker}
        </p>
        <dl className="stats">
          <div>
            <dt>{fmtNum(tln.couples, t.locale)}</dt>
            <dd>{t.proofCouples}</dd>
          </div>
          <div>
            <dt>{fmtNum(tln.sessions, t.locale)}</dt>
            <dd>{t.proofSessions}</dd>
          </div>
          <div>
            <dt>{fmtNum(tln.members, t.locale)}</dt>
            <dd>{t.proofMembers}</dd>
          </div>
        </dl>
        <p className="proof-note">
          {tln.live ? t.proofLive : t.proofSnapshot}{' '}
          <a href={TLN_STORIES_URL} target="_blank" rel="noreferrer">
            {t.proofStories} →
          </a>
        </p>
      </section>

      <section className="section how">
        <h2>{t.howTitle}</h2>
        <ol className="how-list">
          {t.how.map((s, i) => (
            <li key={s.title}>
              <span className="how-num">{i + 1}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="section why">
        <div>
          <h2>{t.whyTitle}</h2>
          <p className="lead">{t.whyBody}</p>
        </div>
        <RoomPreview t={t} />
      </section>

      <section className="section promises">
        <h2>{t.promisesTitle}</h2>
        <ul>
          {t.promises.map((p) => (
            <li key={p}>
              <IconCheck />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section faq">
        <h2>{t.faqTitle}</h2>
        {t.faq.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>

      <section className="final">
        <LanternMark />
        <h2 className="display">{t.finalTitle}</h2>
        <a className="btn btn-primary btn-lg" href={start}>
          {cta}
        </a>
        <p className="cta-note">
          <IconShield />
          <span>{t.ctaNote}</span>
        </p>
      </section>

      <footer className="site-footer">
        <p className="site-footer-brand">
          <Seal /> Secret Admirer
        </p>
        <p>{t.promise}</p>
        <p className="site-footer-links">
          <span>{t.proofKicker}</span>
          <a href={TLN_URL} target="_blank" rel="noreferrer">
            Taaruf Lalu Nikah
          </a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            {t.codeLink}
          </a>
        </p>
      </footer>
    </div>
  )
}

/** Two lanterns joined by a thread: two people who chose each other, one connection. Decorative. */
function LanternScene({ t }: { t: Strings }) {
  return (
    <div className="scene" aria-hidden="true">
      <svg viewBox="0 0 420 450" className="scene-svg">
        <LanternDefs />
        <g className="stars">
          <circle cx="40" cy="70" r="1.6" />
          <circle cx="380" cy="60" r="1.3" />
          <circle cx="330" cy="425" r="1.4" />
          <circle cx="40" cy="300" r="1.2" />
          <circle cx="210" cy="30" r="1.1" />
          <circle cx="400" cy="300" r="1.2" />
        </g>
        <path className="thread" d="M125 330 Q215 410 300 270" />
        <g className="sway sway-a">
          <g transform="translate(62 150) scale(1.25)">
            <Lantern />
          </g>
        </g>
        <g className="sway sway-b">
          <g transform="translate(232 70) scale(1.4)">
            <Lantern />
          </g>
        </g>
      </svg>
      <span className="scene-chip chip-a">
        <IconLock />
        {t.sceneSaved}
      </span>
      <span className="scene-chip chip-b">
        <IconDoor />
        {t.sceneRoom}
      </span>
    </div>
  )
}

function LanternDefs() {
  return (
    <defs>
      <radialGradient id="lglow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#ffd98a" stopOpacity=".55" />
        <stop offset=".45" stopColor="#e8b04f" stopOpacity=".18" />
        <stop offset="1" stopColor="#e8b04f" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lcore" cx="50%" cy="55%" r="60%">
        <stop offset="0" stopColor="#fff1c4" />
        <stop offset=".55" stopColor="#f2c167" />
        <stop offset="1" stopColor="#b9792a" />
      </radialGradient>
      <linearGradient id="lgold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f7dc98" />
        <stop offset="1" stopColor="#c8913c" />
      </linearGradient>
    </defs>
  )
}

function Lantern() {
  return (
    <g>
      <line x1="50" y1="-400" x2="50" y2="40" stroke="#c9a14f" strokeWidth="1.6" opacity=".7" />
      <circle cx="50" cy="104" r="62" fill="url(#lglow)" />
      <circle cx="50" cy="44" r="5" fill="none" stroke="url(#lgold)" strokeWidth="2.4" />
      <path d="M33 72 Q50 42 67 72 Z" fill="url(#lgold)" />
      <rect x="29" y="70" width="42" height="6" rx="3" fill="url(#lgold)" />
      <path
        d="M31 76 H69 L80 106 L69 148 H31 L20 106 Z"
        fill="url(#lcore)"
        stroke="url(#lgold)"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M42 76 L37 106 L42 148 M58 76 L63 106 L58 148 M50 76 V148 M20 106 H80"
        stroke="#b98a35"
        strokeWidth="1.4"
        fill="none"
        opacity=".75"
      />
      <path d="M33 148 H67 L59 163 H41 Z" fill="url(#lgold)" />
      <circle cx="50" cy="170" r="4.2" fill="url(#lgold)" />
    </g>
  )
}

function LanternMark() {
  return (
    <svg viewBox="-14 -24 128 200" width="64" height="100" aria-hidden="true" className="lantern-mark">
      <LanternDefs />
      <Lantern />
    </svg>
  )
}

/** A still picture of a room, labelled as an example so it is never mistaken for a real conversation. */
function RoomPreview({ t }: { t: Strings }) {
  return (
    <figure className="room-preview">
      <div className="room-preview-head">
        <span className="badge status-open">{t.staffOpen}</span>
        <span>{t.roomTitle}</span>
      </div>
      <p className="msg-system">{t.sysOpened}</p>
      {t.roomPreview.map((m) => (
        <div key={m.who} className={`msg${m.side === 'mine' ? ' mine' : ''}${m.side === 'staff' ? ' staff' : ''}`}>
          <span className="msg-meta">{m.who}</span>
          <span className="msg-body">{m.body}</span>
        </div>
      ))}
      <figcaption>{t.roomPreviewCaption}</figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------- judges sandbox (linked only from the submission)

function Judges({ t, onDemo }: { t: Strings; onDemo: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  return (
    <section className="judges">
      <p className="kicker">{t.judgesKicker}</p>
      <h1 className="display">{t.judgesTitle}</h1>
      <p className="lead">{t.judgesBody}</p>
      <ol className="how-list compact">
        {t.judgesSteps.map((s, i) => (
          <li key={s}>
            <span className="how-num">{i + 1}</span>
            <p>{s}</p>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-primary btn-lg"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setErr('')
          try {
            await onDemo()
          } catch (e) {
            setErr(e instanceof ApiError ? (t.errors[e.code] ?? t.error) : t.error)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? t.loading : t.judgesBtn}
      </button>
      {err && <p className="error">{err}</p>}
    </section>
  )
}

// ---------------------------------------------------------------- verify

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
      <h1 className="display-sm">{t.verifyTitle}</h1>
      <p className="lead">{t.verifyBody}</p>
      {state === 'loading' && <p className="muted">{t.loading}</p>}
      {state === 'error' && <p className="error">{t.error}</p>}
      {auth && state !== 'loading' && (
        <div className="card code-card">
          <p className="code">{auth.code}</p>
          {state === 'waiting' ? (
            <>
              <a className="btn btn-primary" href={auth.waLink} target="_blank" rel="noreferrer">
                <IconWhatsApp />
                {t.verifySend}
              </a>
              <p className="muted small">{t.verifyManual(fmtWa(auth.waNumber))}</p>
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
      <p className="safety">
        <IconShield />
        <span>{t.verifySafety}</span>
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- profile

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
      <h1 className="display-sm">{t.profileTitle}</h1>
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

// ---------------------------------------------------------------- home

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

function SavedByCard({ t, n }: { t: Strings; n: number }) {
  if (n > 0) {
    return (
      <div className="saved-by is-some" role="status">
        <span className="saved-by-num" aria-hidden="true">
          {n}
        </span>
        <div>
          <p className="saved-by-title">
            <span className="sr-only">{n} </span>
            {t.savedByLabel(n)}
          </p>
          <p className="saved-by-body">{t.savedByBody(n)}</p>
          <p className="saved-by-hint">{t.savedByHint}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="saved-by" role="status">
      <span className="saved-by-num is-zero">0</span>
      <div>
        <p className="saved-by-title">{t.savedByZeroTitle}</p>
        <p className="saved-by-body">{t.savedByZeroBody}</p>
      </div>
    </div>
  )
}

function StatusShareCard({ t, highlight }: { t: Strings; highlight: boolean }) {
  const tln = useProof()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const proofLine = `${t.cardProof} · ${fmtNum(tln.couples, t.locale)} ${t.proofCouples}`
  return (
    <div className={`card status-card${highlight ? ' is-highlight' : ''}`}>
      <div className="status-card-art" aria-hidden="true">
        <LanternMark />
      </div>
      <div className="status-card-text">
        <p className="status-card-title">{t.statusTitle}</p>
        <p className="muted small">{t.statusBody}</p>
      </div>
      <div className="status-card-action">
        <button
          type="button"
          className="btn btn-wa"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setNote('')
            try {
              const r = await shareStatusCard(t, proofLine)
              if (r === 'downloaded') setNote(t.statusSaved)
            } catch {
              setNote(t.error)
            } finally {
              setBusy(false)
            }
          }}
        >
          <IconWhatsApp />
          {busy ? t.statusPreparing : t.statusBtn}
        </button>
        {note && <p className="ok-note">{note}</p>}
      </div>
    </div>
  )
}

function InstallCard({ t, install }: { t: Strings; install: { state: InstallState; install: () => Promise<void> } }) {
  if (install.state !== 'prompt' && install.state !== 'ios') return null
  return (
    <div className="card install-card">
      <img src="/icons/icon-192.png" alt="" width="48" height="48" />
      <div>
        <p className="status-card-title">{t.installTitle}</p>
        <p className="muted small">{install.state === 'ios' ? t.installIos : t.installBody}</p>
      </div>
      {install.state === 'prompt' && (
        <button type="button" className="chip chip-gold" onClick={install.install}>
          {t.install}
        </button>
      )}
    </div>
  )
}

function Home({
  t,
  me,
  demo,
  install,
  onChange,
  onSignOut,
}: {
  t: Strings
  me: Me | null
  demo: Persona[] | null
  install: { state: InstallState; install: () => Promise<void> }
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

  // rooms appear when a guide opens them, and savedBy can change, so keep the home screen fresh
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
    <section className="home">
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

      <SavedByCard t={t} n={me.savedBy ?? 0} />

      <div className="section-head">
        <h1 className="display-sm">{t.homeTitle}</h1>
        <span className="pill">{t.count(me.limits.active, me.limits.maxActive)}</span>
      </div>

      {me.niat.length === 0 && <p className="muted">{t.empty}</p>}

      <ul className="niat-list">
        {me.niat.map((n) => (
          <li key={n.id} className="card niat">
            <span className="niat-seal" aria-hidden="true">
              <IconLock />
            </span>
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
          <p className="muted small">{t.oneNameNote}</p>
          {err && <p className="error">{err}</p>}
          {saved && <p className="ok-note">{t.savedNote}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy || !phone.trim()}>
            <IconLock />
            {t.saveSecretly}
          </button>
        </form>
      )}

      {/* shown in the sandbox too: the card names nobody, and judges should see the loop */}
      <StatusShareCard t={t} highlight={saved || (me.savedBy ?? 0) === 0} />
      {!me.user.isDemo && <InstallCard t={t} install={install} />}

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

// ---------------------------------------------------------------- staff console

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
      <h1 className="display-sm">{t.staffTitle}</h1>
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

// ---------------------------------------------------------------- room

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
      <h1 className="display-sm">{t.roomTitle}</h1>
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

// ---------------------------------------------------------------- invite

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
    <section className="hero-invite">
      <div className="reveal">
        <LanternMark />
        <h1 className="display">{t.inviteTitle}</h1>
      </div>
      <p className="lead">{t.inviteBody}</p>
      <a className="btn btn-primary btn-lg" href={session.token ? '#/home' : '#/verify'}>
        {t.inviteCta}
      </a>
      <p className="cta-note">
        <IconShield />
        <span>{t.ctaNote}</span>
      </p>
    </section>
  )
}

function Redirect({ to }: { to: string }) {
  useEffect(() => go(to), [to])
  return null
}

// ---------------------------------------------------------------- icons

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

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="icon"
    >
      {children}
    </svg>
  )
}

const IconLock = () => (
  <Icon>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
)
const IconDoor = () => (
  <Icon>
    <path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21" />
    <path d="M4 21h16M14.5 12.5h.01" />
  </Icon>
)
const IconEye = () => (
  <Icon size={22}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)
const IconCheck = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="m8.5 12.2 2.4 2.4 4.6-5" />
  </Icon>
)
const IconShield = () => (
  <Icon size={16}>
    <path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6l-7-3Z" />
    <path d="m9.5 12 1.8 1.8 3.4-3.6" />
  </Icon>
)
const IconDownload = () => (
  <Icon size={16}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
  </Icon>
)
const IconWhatsApp = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="icon" fill="currentColor">
    <path d="M12 2.2a9.7 9.7 0 0 0-8.4 14.6L2.3 21.8l5.1-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2l-.5-.4Z" />
  </svg>
)
