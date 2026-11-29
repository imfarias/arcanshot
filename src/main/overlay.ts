import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import type {
  AppSettings,
  CaptureMode,
  DisplayInfo,
  OverlayInitData,
  Rect,
  WindowInfo
} from '@shared/types'
import { selectCaptureWindows } from '@shared/windowPick'
import { captureAllDisplays } from './capture'
import type { DisplayCacheStore } from './displayCacheStore'
import { pickCapturesForWindow, planOverlayWindows } from './overlayLayout'
import { foregroundWindow, listWindows } from './windowList'

const overlayWindows = new Set<BrowserWindow>()
const initDataByWebContents = new Map<number, OverlayInitData>()
let _cacheStore: DisplayCacheStore | null = null

export function setDisplayCacheStore(store: DisplayCacheStore): void {
  _cacheStore = store
}

export function isCapturing(): boolean {
  return overlayWindows.size > 0
}

export function getInitData(webContentsId: number): OverlayInitData | undefined {
  return initDataByWebContents.get(webContentsId)
}

export function closeAllOverlays(): void {
  for (const win of overlayWindows) {
    if (!win.isDestroyed()) win.destroy()
  }
  overlayWindows.clear()
  initDataByWebContents.clear()
}

/** Some com os overlays sem fechá-los (0018: a rolagem precisa ver a tela real). */
export function hideOverlays(): void {
  for (const win of overlayWindows) if (!win.isDestroyed()) win.hide()
}

export function showOverlays(): void {
  for (const win of overlayWindows) if (!win.isDestroyed()) win.show()
}

export function closeOtherOverlays(keepWebContentsId: number): void {
  for (const win of overlayWindows) {
    if (!win.isDestroyed() && win.webContents.id !== keepWebContentsId) {
      initDataByWebContents.delete(win.webContents.id)
      win.destroy()
      overlayWindows.delete(win)
    }
  }
}

export function loadOverlayPage(win: BrowserWindow): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void win.loadURL(`${devUrl}/overlay/index.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/overlay/index.html'))
  }
}

/**
 * Registra uma janela de overlay externa (ex: janela de re-edição da galeria)
 * nas estruturas internas — `overlayWindows` e `initDataByWebContents` —
 * de modo que `closeAllOverlays` e `overlay:init` a encontrem normalmente.
 */
export function registerOverlayEntry(win: BrowserWindow, initData: OverlayInitData): void {
  initDataByWebContents.set(win.webContents.id, initData)
  win.on('closed', () => {
    overlayWindows.delete(win)
    initDataByWebContents.delete(win.webContents.id)
  })
  overlayWindows.add(win)
}

/**
 * Cria uma janela de overlay e já começa a carregar a página.
 * Retorna a janela e uma promise que resolve quando `ready-to-show` disparar.
 * A janela é mostrada externamente após os dados de init estarem prontos.
 */
function createOverlayWindowAndLoad(bounds: {
  x: number
  y: number
  width: number
  height: number
}): { win: BrowserWindow; readyPromise: Promise<void> } {
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    show: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    enableLargerThanScreen: true,
    backgroundColor: '#000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setBounds(bounds)
  win.on('closed', () => {
    overlayWindows.delete(win)
  })
  overlayWindows.add(win)

  const readyPromise = new Promise<void>((resolve) => {
    win.once('ready-to-show', resolve)
  })

  loadOverlayPage(win)
  return { win, readyPromise }
}

function getAllDisplayInfos(): DisplayInfo[] {
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    bounds: d.bounds,
    scaleFactor: d.scaleFactor
  }))
}

/**
 * Janelas abertas que o Ctrl+clique pode capturar (0011), em DIP do desktop, de cima para baixo.
 * Roda ANTES de criar os overlays: assim nenhuma janela do ArcanShot entra na lista e a ordem
 * de empilhamento é a mesma da imagem congelada. Qualquer falha devolve [] (recurso desligado).
 */
function collectWindows(displays: DisplayInfo[]): WindowInfo[] {
  try {
    const raw = listWindows()
    if (raw.length === 0) return []
    const screens = displays.map((d) => screen.dipToScreenRect(null, d.bounds))
    return selectCaptureWindows(raw, { excludeHandles: new Set(), screens }).map((w) => {
      const dip = screen.screenToDipRect(null, w.rect)
      return { x: dip.x, y: dip.y, width: dip.width, height: dip.height, title: w.title }
    })
  } catch {
    return []
  }
}

/**
 * A janela em foco (0013), em DIP, ou undefined quando não há uma que valha (área de trabalho,
 * barra de tarefas, ferramenta) — aí a seleção abre normal. Lida antes de criar os overlays.
 */
function collectForeground(displays: DisplayInfo[]): Rect | undefined {
  try {
    const fg = foregroundWindow()
    if (!fg) return undefined
    const screens = displays.map((d) => screen.dipToScreenRect(null, d.bounds))
    const [w] = selectCaptureWindows([fg], { excludeHandles: new Set(), screens })
    if (!w) return undefined
    const dip = screen.screenToDipRect(null, w.rect)
    return { x: dip.x, y: dip.y, width: dip.width, height: dip.height }
  } catch {
    return undefined
  }
}

export interface CaptureOptions {
  /** 0013: abrir já com a janela em foco selecionada (atalho da janela ativa). */
  activeWindow?: boolean
}

export async function startCapture(
  mode: CaptureMode,
  settings: AppSettings,
  options: CaptureOptions = {}
): Promise<void> {
  if (isCapturing()) return

  // Usa displays do cache se disponíveis; caso contrário consulta o SO.
  // O cache é de sessões anteriores — bounds podem estar ligeiramente desatualizados,
  // mas captureAllDisplays() sempre usa screen.getAllDisplays() internamente para garantir
  // conteúdo visual correto.
  const displayInfos: DisplayInfo[] = _cacheStore?.load() ?? getAllDisplayInfos()
  const preselect = mode === 'area' && options.activeWindow ? collectForeground(displayInfos) : undefined
  const windows = mode === 'area' ? collectWindows(displayInfos) : undefined

  type WinEntry = { win: BrowserWindow; readyPromise: Promise<void>; displayId: number | null }

  // Consultas ao SO sob demanda: o modo `area` (caminho quente do atalho principal)
  // não paga nenhuma chamada a `screen` além da lista de displays, que vem do cache.
  const plans = planOverlayWindows(mode, displayInfos, {
    cursorDisplayId:
      mode === 'full' ? screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id : null,
    primaryDisplayId: mode === 'all' ? screen.getPrimaryDisplay().id : null
  })

  const windowEntries: WinEntry[] = plans.map(({ bounds, displayId }) => ({
    ...createOverlayWindowAndLoad(bounds),
    displayId
  }))

  try {
    // Captura e carregamento das janelas correm em paralelo.
    // As janelas são mostradas assim que carregam (feedback imediato ao usuário);
    // a captura chega via polling IPC (overlay:init) logo em seguida.
    const capturePromise = captureAllDisplays()

    await Promise.all(
      windowEntries.map(async ({ win, readyPromise }) => {
        await readyPromise
        win.show()
        win.focus()
      })
    )

    const captures = await capturePromise

    for (const { win, displayId } of windowEntries) {
      const initData: OverlayInitData = {
        mode,
        displays: pickCapturesForWindow(captures, displayId),
        settings,
        ...(windows && windows.length > 0 ? { windows } : {}),
        ...(preselect ? { preselect } : {})
      }
      initDataByWebContents.set(win.webContents.id, initData)
    }

    // Atualiza cache em background com layout atual vindo da captura
    if (_cacheStore) {
      const store = _cacheStore
      const freshInfos: DisplayInfo[] = captures.map((c) => ({
        id: c.displayId,
        bounds: c.bounds,
        scaleFactor: c.scaleFactor
      }))
      setImmediate(() => store.save(freshInfos))
    }
  } catch (err) {
    closeAllOverlays()
    throw err
  }
}

/**
 * Editor de imagem única (0018: o resultado da rolagem). Janela comum, 85% do monitor
 * principal; o editor ajusta a imagem para caber, como na re-edição da galeria.
 */
export function openImageEditor(dataUrl: string, settings: AppSettings, mode: 'scroll'): void {
  const primary = screen.getPrimaryDisplay()
  const w = Math.round(primary.workArea.width * 0.85)
  const h = Math.round(primary.workArea.height * 0.85)
  const win = new BrowserWindow({
    x: primary.workArea.x + Math.round((primary.workArea.width - w) / 2),
    y: primary.workArea.y + Math.round((primary.workArea.height - h) / 2),
    width: w,
    height: h,
    title: 'ArcanShot — Captura com rolagem',
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f0f13',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })
  registerOverlayEntry(win, {
    mode,
    displays: [{ displayId: 0, bounds: { x: 0, y: 0, width: w, height: h }, scaleFactor: 1, dataUrl }],
    settings
  })
  win.once('ready-to-show', () => {
    win.show()
    win.focus()
  })
  loadOverlayPage(win)
}
