import { BrowserWindow, clipboard, ipcMain, nativeImage, screen } from 'electron'
import { join } from 'node:path'
import type { Rect } from '@shared/types'
import { nextOpacity, pinBounds, zoomBounds } from './pinLayout'

// Prints fixados na tela (0015): janelas sem moldura, sempre no topo, uma por imagem.

interface PinEntry {
  win: BrowserWindow
  dataUrl: string
  opacity: number
}

const pins = new Map<number, PinEntry>()

function loadPinPage(win: BrowserWindow): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) void win.loadURL(`${devUrl}/pin/index.html`)
  else void win.loadFile(join(__dirname, '../renderer/pin/index.html'))
}

/** Abre uma janela fixada com a imagem. `anchor` (DIP) é onde a seleção estava. */
export function openPin(dataUrl: string, anchor?: Rect): void {
  const image = nativeImage.createFromDataURL(dataUrl)
  if (image.isEmpty()) throw new Error('Imagem inválida')
  const size = image.getSize()
  const display = anchor
    ? screen.getDisplayMatching(anchor)
    : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const bounds = pinBounds(size, display.scaleFactor, display.workArea, anchor)

  const win = new BrowserWindow({
    ...bounds,
    title: 'ArcanShot — Print fixado',
    frame: false,
    resizable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: true,
    show: false,
    backgroundColor: '#0f0f13',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })
  win.setAlwaysOnTop(true, 'floating')
  win.setAspectRatio(bounds.width / bounds.height)
  const id = win.webContents.id
  pins.set(id, { win, dataUrl, opacity: 1 })
  win.once('closed', () => pins.delete(id))
  win.once('ready-to-show', () => win.showInactive())
  loadPinPage(win)
}

function entryFor(senderId: number): PinEntry | null {
  const e = pins.get(senderId)
  return e && !e.win.isDestroyed() ? e : null
}

export function registerPinIpc(): void {
  ipcMain.handle('pin:init', (event) => {
    const e = entryFor(event.sender.id)
    return e ? { dataUrl: e.dataUrl, opacity: e.opacity } : null
  })

  ipcMain.handle('pin:close', (event) => {
    entryFor(event.sender.id)?.win.close()
  })

  ipcMain.handle('pin:copy', (event) => {
    const e = entryFor(event.sender.id)
    if (!e) return { ok: false }
    clipboard.writeImage(nativeImage.createFromDataURL(e.dataUrl))
    return { ok: true }
  })

  ipcMain.handle('pin:zoom', (event, factor: unknown) => {
    const e = entryFor(event.sender.id)
    if (!e || typeof factor !== 'number') return
    const area = screen.getDisplayMatching(e.win.getBounds()).workArea
    const next = zoomBounds(e.win.getBounds(), factor, area)
    e.win.setAspectRatio(next.width / next.height)
    e.win.setBounds(next)
  })

  ipcMain.handle('pin:opacity', (event, value: unknown) => {
    const e = entryFor(event.sender.id)
    if (!e) return
    // sem valor: avança no ciclo 100% → 70% → 40%
    e.opacity = typeof value === 'number' && value >= 0.2 && value <= 1 ? value : nextOpacity(e.opacity)
    e.win.setOpacity(e.opacity)
    return e.opacity
  })

  // Arrastar a janela pelo próprio conteúdo: uma área de arrasto do sistema engoliria a roda
  // (zoom) e o duplo clique (fechar), então o arrasto é feito à mão.
  ipcMain.on('pin:move-by', (event, dx: unknown, dy: unknown) => {
    const e = entryFor(event.sender.id)
    if (!e || typeof dx !== 'number' || typeof dy !== 'number') return
    const [x, y] = e.win.getPosition()
    e.win.setPosition(Math.round(x + dx), Math.round(y + dy))
  })
}
