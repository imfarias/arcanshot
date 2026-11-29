import { BrowserWindow, desktopCapturer, globalShortcut, nativeImage, screen } from 'electron'
import type { AppSettings, Rect } from '@shared/types'
import { Stitcher, framesEqual } from '@shared/stitch'
import type { Frame } from '@shared/stitch'
import { getCursor, inputAvailable, setCursor, wheel } from './nativeInput'
import { closeAllOverlays, hideOverlays, openImageEditor, showOverlays } from './overlay'
import { scrollStepNotches } from './scrollPlan'

// Captura com rolagem automática (0018). Esconde o editor, põe o cursor sobre a região,
// gira a roda, fotografa a região a cada passo e emenda (shared/stitch). No fim abre o
// resultado num editor de imagem única.

/** Altura máxima do resultado, em px físicos (o canvas do Chromium tem limite). */
export const MAX_SCROLL_HEIGHT = 20000
const MAX_STEPS = 80
const SETTLE_MS = 260
const FIRST_NOTCHES = 3

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export type ScrollResult = { ok: true; frames: number } | { ok: false; error: string }

/** Região em DIP → recorte em px físicos dentro da imagem do monitor que a contém. */
function regionOnDisplay(rect: Rect): { display: Electron.Display; crop: Rect } | null {
  const display = screen.getDisplayMatching(rect)
  const b = display.bounds
  const x = Math.max(rect.x, b.x)
  const y = Math.max(rect.y, b.y)
  const r = Math.min(rect.x + rect.width, b.x + b.width)
  const bt = Math.min(rect.y + rect.height, b.y + b.height)
  if (r - x < 40 || bt - y < 40) return null
  const sf = display.scaleFactor
  return {
    display,
    crop: {
      x: Math.round((x - b.x) * sf),
      y: Math.round((y - b.y) * sf),
      width: Math.round((r - x) * sf),
      height: Math.round((bt - y) * sf)
    }
  }
}

async function captureRegion(display: Electron.Display, crop: Rect): Promise<Frame> {
  const sf = display.scaleFactor
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: {
      width: Math.round(display.bounds.width * sf),
      height: Math.round(display.bounds.height * sf)
    }
  })
  const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0]
  if (!source || source.thumbnail.isEmpty()) throw new Error('Não foi possível fotografar a tela')
  const img = source.thumbnail.crop(crop)
  const { width, height } = img.getSize()
  return { data: new Uint8Array(img.toBitmap()), width, height }
}

/** Fotografa até duas vezes seguidas iguais (a página terminou de rolar/animar), no máximo 3. */
async function captureSettled(display: Electron.Display, crop: Rect): Promise<Frame> {
  let prev = await captureRegion(display, crop)
  for (let i = 0; i < 2; i++) {
    await sleep(90)
    const next = await captureRegion(display, crop)
    if (framesEqual(prev, next)) return next
    prev = next
  }
  return prev
}

/** Faixa discreta no topo do monitor; fica de fora das fotos (proteção de conteúdo). */
function statusWindow(display: Electron.Display, rect: Rect): BrowserWindow {
  const width = 360
  const height = 44
  const area = display.workArea
  const atTop = rect.y - area.y > height + 16
  const win = new BrowserWindow({
    x: Math.round(area.x + (area.width - width) / 2),
    y: atTop ? area.y + 8 : area.y + area.height - height - 8,
    width,
    height,
    frame: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#18181b',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  win.setContentProtection(true)
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true)
  const html = `<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#18181b;color:#e4e4e7;font:600 13px 'Segoe UI',sans-serif;border:1px solid #3f3f46;box-sizing:border-box">Rolando e capturando… <span style="opacity:.7;margin-left:6px">Esc para parar</span></body>`
  void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  win.once('ready-to-show', () => win.showInactive())
  return win
}

export async function runScrollCapture(rect: Rect, settings: AppSettings): Promise<ScrollResult> {
  if (![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite)) {
    return { ok: false, error: 'Região inválida' }
  }
  if (!inputAvailable()) {
    return { ok: false, error: 'Rolagem automática indisponível neste computador' }
  }
  const region = regionOnDisplay(rect)
  if (!region) return { ok: false, error: 'Selecione uma área maior para rolar' }
  const { display, crop } = region

  const cursor = getCursor()
  let stopped = false
  const stopKey = 'Escape'
  const hasStopKey = (() => {
    try {
      return globalShortcut.register(stopKey, () => {
        stopped = true
      })
    } catch {
      return false
    }
  })()
  let status: BrowserWindow | null = null

  try {
    hideOverlays()
    await sleep(180) // o editor some e a tela real volta a ser desenhada
    status = statusWindow(display, rect)

    const center = screen.dipToScreenPoint({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })
    setCursor(center)
    await sleep(60)

    const stitcher = new Stitcher(await captureSettled(display, crop), MAX_SCROLL_HEIGHT)
    let notches = FIRST_NOTCHES
    for (let step = 0; step < MAX_STEPS && !stopped; step++) {
      setCursor(center) // a pessoa pode ter mexido o mouse
      wheel(-notches)
      await sleep(SETTLE_MS)
      const frame = await captureSettled(display, crop)
      const r = stitcher.push(frame)
      if (r === 'end' || r === 'limit') break
      if (r === 'nomatch') {
        // Rolou demais (sem sobreposição): volta o que rolou e tenta com passos menores.
        if (notches <= 1) break
        wheel(notches)
        await sleep(SETTLE_MS)
        notches = Math.max(1, Math.floor(notches / 2))
        continue
      }
      notches = scrollStepNotches(stitcher.lastShift, notches, stitcher.bandHeight)
    }

    const out = stitcher.result()
    const image = nativeImage.createFromBitmap(Buffer.from(out.data.buffer, out.data.byteOffset, out.data.byteLength), {
      width: out.width,
      height: out.height
    })
    closeAllOverlays()
    openImageEditor(image.toDataURL(), settings, 'scroll')
    return { ok: true, frames: stitcher.frames }
  } catch (err) {
    showOverlays()
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  } finally {
    if (cursor) setCursor(cursor)
    if (hasStopKey) globalShortcut.unregister(stopKey)
    if (status && !status.isDestroyed()) status.destroy()
  }
}
