import type { Point } from '@shared/types'

// Cursor e roda do mouse (0018, captura com rolagem), via koffi no user32. Mesmo padrão do
// windowList: carga sob demanda e nunca lança; sem Windows ou com erro, `available` é false.

const MOUSEEVENTF_WHEEL = 0x0800
/** Um "clique" da roda, como o Windows define. */
export const WHEEL_DELTA = 120

interface Native {
  getCursor(): Point
  setCursor(p: Point): void
  wheel(notches: number): void
}

let native: Native | null | undefined

function load(): Native | null {
  if (native !== undefined) return native
  native = null
  if (process.platform !== 'win32') return native
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi') as typeof import('koffi')
    const user32 = koffi.load('user32.dll')
    koffi.struct('POINT', { x: 'int32', y: 'int32' })
    const GetCursorPos = user32.func('bool __stdcall GetCursorPos(_Out_ POINT *p)')
    const SetCursorPos = user32.func('bool __stdcall SetCursorPos(int x, int y)')
    // mouse_event é a forma curta do SendInput para um evento só; dwData com sinal (rolar para baixo é negativo)
    const mouseEvent = user32.func(
      'void __stdcall mouse_event(uint32 flags, uint32 dx, uint32 dy, int32 data, uintptr_t extra)'
    )
    native = {
      getCursor(): Point {
        const p = { x: 0, y: 0 }
        GetCursorPos(p)
        return { x: p.x, y: p.y }
      },
      setCursor(p: Point): void {
        SetCursorPos(Math.round(p.x), Math.round(p.y))
      },
      wheel(notches: number): void {
        // positivo = para cima; a captura rola para baixo, então chama com negativo
        mouseEvent(MOUSEEVENTF_WHEEL, 0, 0, Math.round(notches * WHEEL_DELTA), 0)
      }
    }
  } catch {
    native = null
  }
  return native
}

export function inputAvailable(): boolean {
  return load() !== null
}

/** Posição do cursor em pixels físicos; null sem a biblioteca. */
export function getCursor(): Point | null {
  try {
    return load()?.getCursor() ?? null
  } catch {
    return null
  }
}

/** Move o cursor (pixels físicos). false se não deu. */
export function setCursor(p: Point): boolean {
  try {
    const n = load()
    if (!n) return false
    n.setCursor(p)
    return true
  } catch {
    return false
  }
}

/** Gira a roda: `notches` negativos rolam para baixo. false se não deu. */
export function wheel(notches: number): boolean {
  try {
    const n = load()
    if (!n) return false
    n.wheel(notches)
    return true
  } catch {
    return false
  }
}
