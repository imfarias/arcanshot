import { contextBridge, ipcRenderer } from 'electron'
import type { AppSettings, ArcanshotApi, CaptureMode, Rect } from '@shared/types'

const api: ArcanshotApi = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (partial: Partial<AppSettings>) => ipcRenderer.invoke('settings:save', partial),
  pickDirectory: () => ipcRenderer.invoke('settings:pick-dir'),
  startCapture: (mode: CaptureMode) => ipcRenderer.invoke('capture:start', mode),
  overlayInit: () => ipcRenderer.invoke('overlay:init'),
  beginEdit: () => ipcRenderer.invoke('overlay:begin-edit'),
  cancelOverlay: () => ipcRenderer.invoke('overlay:cancel'),
  copyImage: (dataUrl: string, background?: string) =>
    ipcRenderer.invoke('editor:copy', dataUrl, background),
  copyColor: (value: string) => ipcRenderer.invoke('editor:copy-color', value),
  saveImage: (dataUrl: string, background?: string) =>
    ipcRenderer.invoke('editor:save', dataUrl, background),
  saveImageAs: (dataUrl: string, background?: string) =>
    ipcRenderer.invoke('editor:save-as', dataUrl, background),
  ocrImage: (dataUrl: string) => ipcRenderer.invoke('editor:ocr', dataUrl),
  pinImage: (dataUrl: string, bounds?: Rect) => ipcRenderer.invoke('editor:pin', dataUrl, bounds),
  pinInit: () => ipcRenderer.invoke('pin:init'),
  pinClose: () => ipcRenderer.invoke('pin:close'),
  pinCopy: () => ipcRenderer.invoke('pin:copy'),
  pinZoom: (factor: number) => ipcRenderer.invoke('pin:zoom', factor),
  pinSetOpacity: (opacity: number) => ipcRenderer.invoke('pin:opacity', opacity),
  pinMoveBy: (dx: number, dy: number) => ipcRenderer.send('pin:move-by', dx, dy),
  scrollCapture: (rect: Rect) => ipcRenderer.invoke('editor:scroll-capture', rect),
  getVersion: () => ipcRenderer.invoke('app:version'),
  galleryInit: () => ipcRenderer.invoke('gallery:init'),
  gallerySaveAll: () => ipcRenderer.invoke('gallery:save-all'),
  galleryExportPdf: (options?: { uniformSize?: boolean }) =>
    ipcRenderer.invoke('gallery:export-pdf', options),
  // sendSync garante que startDrag é chamado durante o gesto de drag (sincrono)
  galleryDragItems: (indices: number[]) =>
    ipcRenderer.sendSync('gallery:drag-items-sync', indices) as { ok: boolean },
  galleryEditItem: (index: number) => ipcRenderer.invoke('gallery:edit-item', index),
  galleryClose: () => ipcRenderer.invoke('gallery:close'),
  onGalleryRefresh: (callback: () => void) => {
    const listener = () => callback()
    ipcRenderer.on('gallery:refresh', listener)
    return () => {
      ipcRenderer.removeListener('gallery:refresh', listener)
    }
  }
}

contextBridge.exposeInMainWorld('arcanshot', api)
