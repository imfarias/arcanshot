import { BrowserWindow, Menu, Notification, Tray, app, globalShortcut, nativeImage, shell } from 'electron'
import { join } from 'node:path'
import type { AppSettings, CaptureMode } from '@shared/types'
import { SettingsStore } from './settingsStore'
import { DisplayCacheStore } from './displayCacheStore'
import { CaptureSession } from './captureSession'
import { registerIpcHandlers } from './ipc'
import { setDisplayCacheStore, startCapture } from './overlay'
import { registerPinIpc } from './pin'
import { openGalleryWindow } from './gallery'
import { autoUpdater } from 'electron-updater'
import { UpdateManager, type UpdateNotice } from './updateManager'

if (process.env['ARCANSHOT_USER_DATA']) {
  app.setPath('userData', process.env['ARCANSHOT_USER_DATA'])
}

app.setAppUserModelId('com.fariasbrz.arcanshot')

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
}

let tray: Tray | null = null
let settingsWindow: BrowserWindow | null = null
const DONATE_URL = 'https://arcanshot.vfconsultoria.dev/#apoie'

let store: SettingsStore
let updates: UpdateManager | null = null
// Notificações com clique precisam continuar referenciadas até serem usadas (senão o GC some com o handler)
const liveNotices = new Set<Notification>()

function iconPath(): string {
  // dev: resources/ na raiz; empacotado: resources/ dentro de app.asar (files do builder)
  return app.isPackaged
    ? join(process.resourcesPath, 'app.asar', 'resources', 'icon.png')
    : join(app.getAppPath(), 'resources', 'icon.png')
}

/** `window` (0013): captura de área já com a janela em foco selecionada. */
type CaptureTrigger = CaptureMode | 'window'

function triggerCapture(trigger: CaptureTrigger): void {
  // Não acionar captura enquanto a janela de configurações estiver em foco —
  // permite que o HotkeyInput capture teclas como PrintScreen sem abrir o overlay.
  const focused = BrowserWindow.getFocusedWindow()
  if (focused && settingsWindow && focused === settingsWindow) return

  const mode: CaptureMode = trigger === 'window' ? 'area' : trigger
  void startCapture(mode, store.load(), { activeWindow: trigger === 'window' }).catch((err: unknown) => {
    if (Notification.isSupported()) {
      new Notification({
        title: 'ArcanShot',
        body: `Falha ao capturar: ${err instanceof Error ? err.message : String(err)}`
      }).show()
    }
  })
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus()
    return
  }
  settingsWindow = new BrowserWindow({
    width: 720,
    height: 680,
    title: 'ArcanShot — Configurações',
    // o véu do DESIGN.md: sem clarão branco antes do primeiro paint
    backgroundColor: '#0f0f13',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false
    }
  })
  settingsWindow.on('closed', () => {
    settingsWindow = null
  })
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) {
    void settingsWindow.loadURL(`${devUrl}/settings/index.html`)
  } else {
    void settingsWindow.loadFile(join(__dirname, '../renderer/settings/index.html'))
  }
}

function showUpdateNotice({ title, body, onClick }: UpdateNotice): void {
  if (!Notification.isSupported()) return
  const n = new Notification({ title, body })
  liveNotices.add(n)
  const release = () => liveNotices.delete(n)
  n.on('click', () => {
    release()
    onClick?.()
  })
  n.on('close', release)
  n.show()
}

function registerHotkeys(settings: AppSettings): void {
  globalShortcut.unregisterAll()
  const bindings: { accelerator: string; mode: CaptureTrigger; label: string }[] = [
    { accelerator: settings.hotkeyArea, mode: 'area', label: 'capturar área' },
    { accelerator: settings.hotkeyFull, mode: 'full', label: 'capturar tela atual' },
    { accelerator: settings.hotkeyAll, mode: 'all', label: 'capturar todos os monitores' },
    { accelerator: settings.hotkeyWindow, mode: 'window', label: 'capturar janela ativa' }
  ]
  const failures: string[] = []
  for (const { accelerator, mode, label } of bindings) {
    let registered = false
    try {
      registered = globalShortcut.register(accelerator, () => triggerCapture(mode))
    } catch {
      registered = false
    }
    if (!registered) failures.push(`${accelerator} (${label})`)
  }
  if (failures.length > 0 && settings.showNotifications && Notification.isSupported()) {
    new Notification({
      title: 'ArcanShot — atalho indisponível',
      body: `Não foi possível registrar: ${failures.join(', ')}. Troque o atalho nas Configurações.`
    }).show()
  }
}

function applySettings(settings: AppSettings): void {
  registerHotkeys(settings)
  // setLoginItemSettings só faz sentido no app empacotado — em dev registraria
  // o binário do electron em node_modules como item de inicialização do Windows.
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: settings.launchOnStartup })
  }
  updates?.configure()
}

function createTray(): void {
  const icon = nativeImage.createFromPath(iconPath())
  tray = new Tray(icon.resize({ width: 16, height: 16 }))
  tray.setToolTip('ArcanShot — captura de tela')
  const menu = Menu.buildFromTemplate([
    { label: 'Capturar área', click: () => triggerCapture('area') },
    { label: 'Capturar tela atual', click: () => triggerCapture('full') },
    { label: 'Capturar todos os monitores', click: () => triggerCapture('all') },
    { label: 'Capturar janela ativa', click: () => triggerCapture('window') },
    { type: 'separator' },
    { label: 'Configurações…', click: () => openSettingsWindow() },
    {
      label: 'Verificar atualizações',
      enabled: app.isPackaged,
      click: () => void updates?.check(true)
    },
    { label: 'Apoiar o projeto (Pix)', click: () => void shell.openExternal(DONATE_URL) },
    { type: 'separator' },
    { label: 'Sair', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)
  tray.on('double-click', () => triggerCapture('area'))
}

app.on('second-instance', () => {
  openSettingsWindow()
})

app.whenReady().then(() => {
  store = new SettingsStore(app.getPath('userData'), app.getPath('pictures'))
  setDisplayCacheStore(new DisplayCacheStore(app.getPath('userData')))
  const session = new CaptureSession(
    () => store.load().sequenceTimeoutSec * 1000,
    (items) => openGalleryWindow(items, store.load())
  )
  registerIpcHandlers({ store, applySettings, openSettingsWindow, session })
  registerPinIpc()
  // Atualizações só no app instalado (em dev não há app-update.yml nem instalador)
  if (app.isPackaged) {
    updates = new UpdateManager({
      updater: autoUpdater,
      notify: showUpdateNotice,
      getSettings: () => store.load(),
      currentVersion: app.getVersion(),
      log: (msg) => console.warn(msg)
    })
    updates.start()
  }
  createTray()
  applySettings(store.load())

  if (process.env['ARCANSHOT_OPEN_SETTINGS'] === '1') {
    openSettingsWindow()
  }
})

// App residente na bandeja: não sai quando todas as janelas fecham.
app.on('window-all-closed', () => {
  /* mantém vivo */
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})
