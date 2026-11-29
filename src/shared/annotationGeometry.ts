import type { Point, Rect } from './types'

// Geometria das ferramentas da 0017 (seta curva, régua, balão e lupa de destaque).
// Puro: o desenho no canvas fica em renderer/overlay/lib/editor.ts.

/** Quanto a seta curva se afasta da reta, como fração do comprimento. */
export const CURVE_BOW = 0.25

/**
 * Ponto de controle da curva quadrática: no meio da reta, deslocado na perpendicular.
 * O sentido é fixo (para cima num arrasto da esquerda para a direita): previsível e
 * coerente entre várias setas na mesma imagem.
 */
export function curveControl(start: Point, end: Point, bow = CURVE_BOW): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const len = Math.hypot(dx, dy)
  if (len === 0) return mid
  // (dy, -dx) normalizado: a perpendicular "à esquerda" do sentido do arrasto
  return { x: mid.x + (dy / len) * len * bow, y: mid.y + (-dx / len) * len * bow }
}

/** Ponto da curva quadrática em t ∈ [0, 1]. */
export function quadPoint(a: Point, c: Point, b: Point, t: number): Point {
  const u = 1 - t
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }
}

/** Medida da régua, em px da imagem (= px reais da tela capturada). */
export function rulerMeasure(start: Point, end: Point): { length: number; dx: number; dy: number } {
  const dx = Math.abs(end.x - start.x)
  const dy = Math.abs(end.y - start.y)
  return { length: Math.hypot(dx, dy), dx, dy }
}

/** "240 px"; em diagonal, também a largura e a altura cobertas: "250 px · 240 × 70". */
export function rulerLabel(start: Point, end: Point): string {
  const { length, dx, dy } = rulerMeasure(start, end)
  const main = `${Math.round(length)} px`
  return dx >= 2 && dy >= 2 ? `${main} · ${Math.round(dx)} × ${Math.round(dy)}` : main
}

/** Ampliação padrão da lupa de destaque. */
export const MAGNIFY_ZOOM = 2
const MAGNIFY_GAP = 24

/**
 * Onde fica o círculo da lupa: o diâmetro cobre a maior dimensão da região ampliada.
 * Prefere à direita da região; se não couber, à esquerda, abaixo, acima; por fim, o mais
 * perto possível dentro da imagem. Nunca em cima da própria região, quando há espaço.
 */
export function magnifyPlacement(
  source: Rect,
  zoom: number,
  bounds: Rect
): { center: Point; radius: number } {
  const radius = (Math.max(source.width, source.height) * zoom) / 2
  const cy = source.y + source.height / 2
  const cx = source.x + source.width / 2
  const candidates: Point[] = [
    { x: source.x + source.width + MAGNIFY_GAP + radius, y: cy },
    { x: source.x - MAGNIFY_GAP - radius, y: cy },
    { x: cx, y: source.y + source.height + MAGNIFY_GAP + radius },
    { x: cx, y: source.y - MAGNIFY_GAP - radius }
  ]
  const fits = (p: Point): boolean =>
    p.x - radius >= bounds.x &&
    p.y - radius >= bounds.y &&
    p.x + radius <= bounds.x + bounds.width &&
    p.y + radius <= bounds.y + bounds.height
  const ok = candidates.find(fits)
  if (ok) return { center: ok, radius }
  const clamp = (v: number, lo: number, hi: number): number => (lo > hi ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi))
  const first = candidates[0]
  return {
    center: {
      x: clamp(first.x, bounds.x + radius, bounds.x + bounds.width - radius),
      y: clamp(first.y, bounds.y + radius, bounds.y + bounds.height - radius)
    },
    radius
  }
}

/** Distância mínima entre a ponta e a caixa para o balão ter ponta visível. */
export const CALLOUT_MIN_TAIL = 12
/** Clique sem arrasto: a caixa nasce a este deslocamento da ponta. */
export const CALLOUT_DEFAULT_OFFSET = { x: 40, y: -60 }

/**
 * Caixa e ponta do balão, a partir do ponto apontado (`tail`), do canto da caixa (`at`) e do
 * tamanho medido do texto. A ponta é um triângulo cuja base fica no lado da caixa mais
 * próximo do ponto apontado; com o ponto dentro da caixa, não há ponta.
 */
export function calloutShape(
  tail: Point,
  at: Point,
  text: { width: number; height: number },
  padding: number
): { box: Rect; tail: [Point, Point, Point] | null } {
  const box = { x: at.x, y: at.y, width: text.width + padding * 2, height: text.height + padding * 2 }
  const inside =
    tail.x >= box.x && tail.x <= box.x + box.width && tail.y >= box.y && tail.y <= box.y + box.height
  if (inside) return { box, tail: null }

  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const dx = tail.x - cx
  const dy = tail.y - cy
  // Sai pelo lado que a reta centro→ponta cruza primeiro.
  const horizontal = Math.abs(dx) * box.height > Math.abs(dy) * box.width
  if (horizontal) {
    const half = Math.min(10, box.height / 3)
    const x = dx > 0 ? box.x + box.width : box.x
    const y = Math.min(Math.max(tail.y, box.y + half), box.y + box.height - half)
    return { box, tail: [{ x, y: y - half }, tail, { x, y: y + half }] }
  }
  const half = Math.min(10, box.width / 3)
  const y = dy > 0 ? box.y + box.height : box.y
  const x = Math.min(Math.max(tail.x, box.x + half), box.x + box.width - half)
  return { box, tail: [{ x: x - half, y }, tail, { x: x + half, y }] }
}
