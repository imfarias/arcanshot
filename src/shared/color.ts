// Cores para quem desenha telas (0014): formatos (HEX, RGB, HSL) e contraste WCAG 2.x.
// Puro: usado pelo painel de cores do editor e testado sem DOM.

export interface Rgb {
  r: number
  g: number
  b: number
}

export interface Hsl {
  h: number
  s: number
  l: number
}

/** '#rrggbb' (ou '#rgb') → { r, g, b } 0..255; null se não for uma cor hex. */
export function parseHex(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const v = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1]
  const n = parseInt(v, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function toHex({ r, g, b }: Rgb): string {
  return '#' + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** RGB 0..255 → HSL com h 0..360, s e l 0..100 (arredondados, como os seletores de cor mostram). */
export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) }
}

export function formatRgb({ r, g, b }: Rgb): string {
  return `rgb(${r}, ${g}, ${b})`
}

export function formatHsl(hsl: Hsl): string {
  return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`
}

/** Os três formatos que o painel oferece para copiar, a partir de um hex. */
export function colorFormats(hex: string): { hex: string; rgb: string; hsl: string } | null {
  const rgb = parseHex(hex)
  if (!rgb) return null
  return { hex: toHex(rgb), rgb: formatRgb(rgb), hsl: formatHsl(rgbToHsl(rgb)) }
}

/** Luminância relativa (WCAG 2.x, sRGB). */
export function relativeLuminance({ r, g, b }: Rgb): number {
  const lin = (c: number): number => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** Razão de contraste entre duas cores, de 1 a 21 (a ordem não importa). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

export interface WcagResult {
  /** A razão arredondada para baixo em duas casas, como as ferramentas de contraste mostram. */
  ratio: number
  aaNormal: boolean
  aaLarge: boolean
  aaaNormal: boolean
  aaaLarge: boolean
}

/**
 * Níveis WCAG 2.x. O arredondamento é para BAIXO: 4,499 não pode aparecer como 4,50 e passar
 * no AA (a norma não admite arredondar para cima).
 */
export function wcag(a: Rgb, b: Rgb): WcagResult {
  const raw = contrastRatio(a, b)
  const ratio = Math.floor(raw * 100) / 100
  return {
    ratio,
    aaNormal: raw >= 4.5,
    aaLarge: raw >= 3,
    aaaNormal: raw >= 7,
    aaaLarge: raw >= 4.5
  }
}

/** "4,63:1" — vírgula decimal, como o resto do app em pt-BR. */
export function formatRatio(ratio: number): string {
  return `${ratio.toFixed(2).replace('.', ',')}:1`
}
