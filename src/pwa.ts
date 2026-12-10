import { useEffect, useState } from 'react'

/** The event Chrome fires when the app can be installed. Not in the DOM typings yet. */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // keep the browser's own mini-infobar away; we show our own button
    deferred = e as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent)

export type InstallState = 'installed' | 'prompt' | 'ios' | 'none'

/** What the install button should do on this device right now. */
export function useInstall(): { state: InstallState; install: () => Promise<void> } {
  const read = (): InstallState => (isStandalone() ? 'installed' : deferred ? 'prompt' : isIos() ? 'ios' : 'none')
  const [state, setState] = useState<InstallState>(read)
  useEffect(() => {
    const fn = () => setState(read())
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }, [])
  const install = async () => {
    if (!deferred) return
    const ev = deferred
    deferred = null
    await ev.prompt()
    await ev.userChoice.catch(() => undefined)
    notify()
  }
  return { state, install }
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // offline support is a bonus; the app works without it
    })
  })
}
