import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { api, ApiError, session, type Gender, type Me, type Persona } from './api'
import { detectLang, STRINGS, type Lang, type Strings } from './i18n'

const TLN_URL = 'https://taaruflalunikah.id'

type Route =
  | { name: 'landing' }
  | { name: 'verify' }
  | { name: 'profile' }
  | { name: 'home' }
  | { name: 'match'; id: string }
  | { name: 'invite'; token: string }

function parseHash(hash: string): Route {
  const m = hash.match(/^#\/(match|i)\/([\w-]+)$/)
  if (m) return m[1] === 'match' ? { name: 'match', id: m[2] } : { name: 'invite', token: m[2] }
  if (hash === '#/verify') return { name: 'verify' }
  if (hash === '#/profile') return { name: 'profile' }
  if (hash === '#/home') return { name: 'home' }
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

const fmtPhone = (p: string) => `+${p}`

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
    session.set(personas[0].token)
    await refresh()
    go('/home')
  }

  const switchPersona = async () => {
    if (!demo || !me) return
    const other = demo.find((p) => p.phone !== me.user.phone)
    if (!other) return
    session.set(other.token)
    await refresh()
    go('/home')
  }

  const viewKey = route.name === 'match' ? `match-${route.id}` : route.name

  return (
    <div className="shell">
      <header className="header">
        <a href={me ? '#/home' : '#/'} className="brand">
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
          <span>{t.demoBar(me.user.name ?? '')}</span>
          <button type="button" className="chip" onClick={switchPersona}>
            {t.demoSwitch(demo.find((p) => p.phone !== me.user.phone)?.name ?? '')}
          </button>
        </div>
      )}

      <main className="screen" key={viewKey}>
        {route.name === 'landing' && <Landing t={t} signedIn={Boolean(me)} onDemo={startDemo} />}
        {route.name === 'verify' && <Verify t={t} onSignedIn={refresh} />}
        {route.name === 'profile' && <Profile t={t} me={me} onSaved={refresh} />}
        {route.name === 'home' && (
          <Home t={t} me={me} demo={demo} onChange={refresh} onSignOut={signOut} />
        )}
        {route.name === 'match' && <MatchView t={t} me={me} id={route.id} />}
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
              go(s.needsProfile || !me?.user.name ? '/profile' : '/home')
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
              <button type="button" className="btn btn-primary" onClick={() => {
                  setState('loading')
                  setAttempt((n) => n + 1)
                }}>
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

  if (!session.token) {
    return <Redirect to="/verify" />
  }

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
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [blockPhone, setBlockPhone] = useState('')
  const [blockMsg, setBlockMsg] = useState('')
  const copyTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(copyTimer.current), [])

  if (!session.token) {
    return <Redirect to="/" />
  }
  if (!me) return <p className="muted">{t.loading}</p>
  if (!me.user.name || !me.user.gender) {
    return <Redirect to="/profile" />
  }

  const active = me.niat.filter((n) => n.status === 'active')
  const full = me.limits.active >= me.limits.maxActive
  const other = demo?.find((p) => p.phone !== me.user.phone)

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) return
    setBusy(true)
    setErr('')
    try {
      const res = await api.addNiat(phone.trim(), label.trim())
      setPhone('')
      setLabel('')
      await onChange()
      if (res.matched && res.match) go(`/match/${res.match.id}`)
    } catch (e2) {
      setErr(e2 instanceof ApiError ? (t.errors[e2.code] ?? t.error) : t.error)
    } finally {
      setBusy(false)
    }
  }

  const share = async (id: string, token: string) => {
    const link = `${location.origin}/#/i/${token}`
    const text = t.inviteText(link)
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
      {me.matches.length > 0 && (
        <div className="matches">
          <h2 className="section-title">{t.matchesTitle}</h2>
          {me.matches.map((m) => (
            <a key={m.id} href={`#/match/${m.id}`} className="card match-card">
              <span className="match-name">{m.otherName}</span>
              <span className="muted small">{t.openMatch} →</span>
            </a>
          ))}
        </div>
      )}

      <div className="section-head">
        <h1>{t.homeTitle}</h1>
        <span className="pill">{t.count(me.limits.active, me.limits.maxActive)}</span>
      </div>

      {active.length === 0 && <p className="muted">{t.empty}</p>}

      <ul className="niat-list">
        {active.map((n) => (
          <li key={n.id} className="card niat">
            <div className="niat-main">
              <span className="niat-label">{n.label || fmtPhone(n.toPhone)}</span>
              {n.label && <span className="muted small">{fmtPhone(n.toPhone)}</span>}
            </div>
            <span className="status">
              <span className="dot" aria-hidden="true" />
              {t.waiting}
            </span>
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
      {active.length > 0 && <p className="muted small tip">{t.inviteTip}</p>}

      {demo && other && !me.matches.some((m) => m.otherPhone === other.phone) && (
        <p className="card demo-tip">
          {me.niat.some((n) => n.toPhone === other.phone)
            ? t.demoTipNext(other.name, me.user.phone)
            : t.demoTip(other.name, other.phone)}
        </p>
      )}

      {full ? (
        <p className="muted">{t.limitReached}</p>
      ) : (
        <form onSubmit={add} className="form card">
          <label className="field">
            <span className="field-label">{t.phoneLabel}</span>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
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

function MatchView({ t, me, id }: { t: Strings; me: Me | null; id: string }) {
  const [copied, setCopied] = useState(false)
  if (!me) return <p className="muted">{t.loading}</p>
  const match = me.matches.find((m) => m.id === id)
  if (!match) {
    return <Redirect to="/home" />
  }
  const wali = t.waliText(match.otherName)
  return (
    <section className="match">
      <a href="#/home" className="back">
        ← {t.back}
      </a>
      <div className="reveal">
        <p className="eyebrow">{t.matchEyebrow}</p>
        <h1>
          {me.user.name} <span className="amp">&</span> {match.otherName}
        </h1>
      </div>
      <p className="lead">{t.matchBody}</p>
      <ol className="steps">
        {t.matchSteps.map((s, i) => (
          <li key={s}>
            <span className="step-num">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="stack">
        <button
          type="button"
          className="btn btn-primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(wali)
              setCopied(true)
            } catch {
              window.prompt('', wali)
            }
          }}
        >
          {copied ? t.copied : t.copyWali}
        </button>
        <a className="btn btn-ghost" href={TLN_URL} target="_blank" rel="noreferrer">
          {t.continueTln}
        </a>
      </div>
    </section>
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
