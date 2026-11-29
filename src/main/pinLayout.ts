import type { Rect } from '@shared/types'

// Geometria da janela fixada na tela (0015). Puro, sem Electron, para testar.

/** A janela fixada não ocupa mais que isto da área útil do monitor ao abrir. */
export const PIN_MAX_SHARE = 0.9
/** Nem fica menor que isto no lado menor (some de vista e fica difícil de pegar). */
export const PIN_MIN_SIDE = 48

/**
 * Onde a janela fixada abre. Tamanho: o da imagem em DIP (px ÷ escala), reduzido para caber
 * em 90% da área útil. Posição: onde a seleção estava (o print "descola" do lugar), ou o
 * centro do monitor; sempre dentro da área útil.
 */
export function pinBounds(
  image: { width: number; height: number },
  scaleFactor: number,
  workArea: Rect,
  anchor?: Rect
): Rect {
  const scale = scaleFactor > 0 ? scaleFactor : 1
  let width = image.width / scale
  let height = image.height / scale
  const fit = Math.min(1, (workArea.width * PIN_MAX_SHARE) / width, (workArea.height * PIN_MAX_SHARE) / height)
  width = Math.max(PIN_MIN_SIDE, Math.round(width * fit))
  height = Math.max(PIN_MIN_SIDE, Math.round(height * fit))

  const x0 = anchor ? anchor.x : workArea.x + (workArea.width - width) / 2
  const y0 = anchor ? anchor.y : workArea.y + (workArea.height - height) / 2
  const x = Math.round(Math.min(Math.max(x0, workArea.x), workArea.x + workArea.width - width))
  const y = Math.round(Math.min(Math.max(y0, workArea.y), workArea.y + workArea.height - height))
  return { x, y, width, height }
}

/**
 * Zoom pela roda do mouse: muda o tamanho mantendo a proporção e o centro. Para no menor
 * lado `PIN_MIN_SIDE` e no tamanho da área útil, e a janela não sai dela.
 */
export function zoomBounds(bounds: Rect, factor: number, area: Rect): Rect {
  const max = { width: area.width, height: area.height }
  if (!(factor > 0) || !Number.isFinite(factor)) return bounds
  const aspect = bounds.width / bounds.height
  let width = bounds.width * factor
  let height = bounds.height * factor
  // não sair dos limites, preservando a proporção
  const shrinkToMax = Math.min(1, max.width / width, max.height / height)
  width *= shrinkToMax
  height *= shrinkToMax
  const minScale = Math.max(1, PIN_MIN_SIDE / Math.min(width, height))
  width *= minScale
  height *= minScale
  width = Math.round(width)
  height = Math.round(width / aspect)
  const cx = bounds.x + (bounds.width - width) / 2
  const cy = bounds.y + (bounds.height - height) / 2
  const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi))
  return {
    x: Math.round(clamp(cx, area.x, area.x + area.width - width)),
    y: Math.round(clamp(cy, area.y, area.y + area.height - height)),
    width,
    height
  }
}

/** Opacidades que o botão da janela fixada percorre. */
export const PIN_OPACITIES = [1, 0.7, 0.4] as const

export function nextOpacity(current: number): number {
  const i = PIN_OPACITIES.findIndex((o) => Math.abs(o - current) < 0.01)
  return PIN_OPACITIES[(i + 1) % PIN_OPACITIES.length]
}
