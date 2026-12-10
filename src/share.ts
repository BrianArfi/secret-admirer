// The WhatsApp Status card: a 1080x1920 image drawn on the phone, then handed to the share sheet.
// It never names anyone, so posting it to a Status tells no one who it is for.
import { SITE, type Strings } from './i18n'

const W = 1080
const H = 1920

// The lantern from the landing page, in a 100x180 box (same shapes as Lantern in App.tsx).
const L_BODY = 'M31 76 H69 L80 106 L69 148 H31 L20 106 Z'
const L_CAP = 'M33 72 Q50 42 67 72 Z'
const L_BASE = 'M33 148 H67 L59 163 H41 Z'
const L_RIBS = 'M42 76 L37 106 L42 148 M58 76 L63 106 L58 148 M50 76 V148 M20 106 H80'

function lantern(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  // string up to the top edge
  ctx.strokeStyle = 'rgba(201,161,79,0.7)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(50, -y / s)
  ctx.lineTo(50, 40)
  ctx.stroke()
  // glow
  const glow = ctx.createRadialGradient(50, 106, 0, 50, 106, 70)
  glow.addColorStop(0, 'rgba(255,217,138,0.55)')
  glow.addColorStop(0.45, 'rgba(232,176,79,0.18)')
  glow.addColorStop(1, 'rgba(232,176,79,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(50, 106, 70, 0, Math.PI * 2)
  ctx.fill()
  const gold = ctx.createLinearGradient(0, 40, 0, 175)
  gold.addColorStop(0, '#f7dc98')
  gold.addColorStop(1, '#c8913c')
  // ring
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(50, 44, 5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = gold
  ctx.fill(new Path2D(L_CAP))
  ctx.beginPath()
  ctx.roundRect(29, 70, 42, 6, 3)
  ctx.fill()
  // glass
  const core = ctx.createRadialGradient(50, 112, 2, 50, 112, 48)
  core.addColorStop(0, '#fff1c4')
  core.addColorStop(0.55, '#f2c167')
  core.addColorStop(1, '#b9792a')
  ctx.fillStyle = core
  const body = new Path2D(L_BODY)
  ctx.fill(body)
  ctx.strokeStyle = gold
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.stroke(body)
  ctx.strokeStyle = 'rgba(185,138,53,0.7)'
  ctx.lineWidth = 1.4
  ctx.stroke(new Path2D(L_RIBS))
  ctx.fillStyle = gold
  ctx.fill(new Path2D(L_BASE))
  ctx.beginPath()
  ctx.arc(50, 170, 4.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Splits text into lines that fit `max` pixels with the current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > max && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

export async function drawStatusCard(t: Strings, proofLine: string): Promise<Blob> {
  // the display face must be loaded before canvas can use it
  await Promise.all([document.fonts.load('650 96px Fraunces'), document.fonts.ready]).catch(() => undefined)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no canvas')

  // night sky
  const bg = ctx.createLinearGradient(0, 0, W * 0.5, H)
  bg.addColorStop(0, '#221a3d')
  bg.addColorStop(0.55, '#120e21')
  bg.addColorStop(1, '#0d0a17')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  for (const [cx, cy, r, c] of [
    [W * 0.72, 520, 620, 'rgba(232,194,106,0.20)'],
    [W * 0.1, H, 760, 'rgba(233,169,154,0.12)'],
  ] as const) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, c)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  ctx.fillStyle = 'rgba(247,240,230,0.55)'
  for (const [x, y, r] of [
    [120, 260, 2.6], [930, 210, 2.2], [820, 760, 2], [180, 700, 1.8], [540, 140, 1.6], [990, 980, 2], [70, 1180, 1.6],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // two lanterns joined by a dotted thread: two people, one connection
  ctx.save()
  ctx.strokeStyle = 'rgba(232,194,106,0.85)'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  ctx.setLineDash([3, 18])
  ctx.beginPath()
  ctx.moveTo(340, 650)
  ctx.quadraticCurveTo(560, 790, 745, 540)
  ctx.stroke()
  ctx.restore()
  lantern(ctx, 180, 300, 2.4)
  lantern(ctx, 600, 200, 2.7)

  // words
  const left = 90
  const maxW = W - left * 2
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#e8c26a'
  ctx.font = '700 36px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.letterSpacing = '8px'
  ctx.fillText('SECRET ADMIRER', left, 940)
  ctx.letterSpacing = '0px'

  ctx.fillStyle = '#f7f0e6'
  ctx.font = '650 96px Fraunces, Georgia, serif'
  let y = 1060
  for (const line of wrap(ctx, t.cardTitle, maxW)) {
    ctx.fillText(line, left, y)
    y += 108
  }

  ctx.fillStyle = '#cfc4dd'
  ctx.font = '400 44px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  y += 26
  for (const line of wrap(ctx, t.cardBody, maxW)) {
    ctx.fillText(line, left, y)
    y += 62
  }

  // the address, as a pill
  ctx.font = '700 46px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  const pillW = ctx.measureText(SITE).width + 72
  const pillY = Math.max(y + 50, 1520)
  ctx.fillStyle = 'rgba(232,194,106,0.16)'
  ctx.strokeStyle = 'rgba(232,194,106,0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(left, pillY, pillW, 96, 48)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#f3d68f'
  ctx.fillText(SITE, left + 36, pillY + 64)

  ctx.fillStyle = '#b6abc9'
  ctx.font = '500 34px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  ctx.fillText(proofLine, left, pillY + 160)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  )
}

/**
 * Opens the share sheet with the card (WhatsApp shows "My status" there).
 * Falls back to downloading the image when the browser cannot share files.
 * Returns 'shared', 'downloaded' or 'cancelled'.
 */
export async function shareStatusCard(t: Strings, proofLine: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await drawStatusCard(t, proofLine)
  const file = new File([blob], 'secret-admirer.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: t.statusCaption })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // any other failure: fall through to the download
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'secret-admirer.png'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'downloaded'
}
