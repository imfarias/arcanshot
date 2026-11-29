// Emenda da captura com rolagem (0018). Puro: recebe quadros (4 bytes por pixel, a ordem
// dos canais não importa) do mesmo tamanho e devolve uma imagem alta, sem Electron.
//
// Cada quadro é a mesma região da tela depois de uma rolagem. Entre dois quadros seguidos:
// - o topo e a base que não mudaram de lugar são cabeçalho/rodapé fixos (ou só fundo liso);
// - no meio (a faixa que rola), o conteúdo subiu `shift` linhas.
// A imagem final é o primeiro quadro até o rodapé, mais as linhas novas de cada quadro,
// mais o rodapé do último.

export interface Frame {
  data: Uint8Array
  width: number
  height: number
}

export interface RowSignatures {
  /** Assinatura de cada linha em cada faixa vertical: `hash[faixa * height + linha]`. */
  hash: Uint32Array
  /** 1 quando aquele trecho da linha tem conteúdo (não é todo de uma cor só). */
  informative: Uint8Array
  strips: number
  height: number
}

/**
 * Em quantas faixas verticais cada linha é comparada. A barra de rolagem (o "polegar" desce
 * enquanto o conteúdo sobe) e menus laterais fixos não acompanham a rolagem: em faixas, eles
 * ficam confinados a uma ou duas, que discordam e são descartadas no voto.
 */
export function stripCount(width: number): number {
  return Math.max(1, Math.min(12, Math.floor(width / 48)))
}

/** Assinaturas por linha e por faixa: FNV-1a dos canais de cor (ignora o 4º byte, o alfa). */
export function rowSignatures(f: Frame): RowSignatures {
  const strips = stripCount(f.width)
  const hash = new Uint32Array(strips * f.height)
  const informative = new Uint8Array(strips * f.height)
  const stride = f.width * 4
  for (let s = 0; s < strips; s++) {
    const x0 = Math.floor((s * f.width) / strips) * 4
    const x1 = Math.floor(((s + 1) * f.width) / strips) * 4
    for (let y = 0; y < f.height; y++) {
      let h = 0x811c9dc5
      const row = y * stride
      const c0 = f.data[row + x0]
      const c1 = f.data[row + x0 + 1]
      const c2 = f.data[row + x0 + 2]
      let varied = 0
      for (let x = x0; x < x1; x += 4) {
        const a = f.data[row + x]
        const b = f.data[row + x + 1]
        const c = f.data[row + x + 2]
        h = Math.imul(h ^ a, 0x01000193)
        h = Math.imul(h ^ b, 0x01000193)
        h = Math.imul(h ^ c, 0x01000193)
        if (a !== c0 || b !== c1 || c !== c2) varied = 1
      }
      hash[s * f.height + y] = h >>> 0
      informative[s * f.height + y] = varied
    }
  }
  return { hash, informative, strips, height: f.height }
}

export interface Overlap {
  /** Nada mudou entre os quadros: a página chegou ao fim (ou não rola). */
  identical: boolean
  /** Linhas fixas no topo e na base. */
  top: number
  bottom: number
  /** Quanto o conteúdo da faixa do meio subiu, em linhas. */
  shift: number
  /** Fração das faixas com conteúdo que concordaram com esse deslocamento (0..1). */
  score: number
}

/** Mínimo de linhas com conteúdo na sobreposição para uma faixa votar. */
export const MIN_INFORMATIVE_OVERLAP = 6
/** Fração mínima dessas linhas que precisam casar para a faixa votar num deslocamento. */
export const MIN_OVERLAP_SCORE = 0.9

function rowEqual(prev: RowSignatures, next: RowSignatures, y: number): boolean {
  const h = prev.height
  for (let s = 0; s < prev.strips; s++) if (prev.hash[s * h + y] !== next.hash[s * h + y]) return false
  return true
}

/** O deslocamento que casa uma faixa (ou null se nenhum casa com confiança). */
function stripShift(prev: RowSignatures, next: RowSignatures, strip: number, bandStart: number, bandLen: number): number | null {
  const off = strip * prev.height
  let best: { d: number; score: number } | null = null
  for (let d = 1; d < bandLen; d++) {
    let informative = 0
    let matches = 0
    for (let i = 0; i < bandLen - d; i++) {
      if (!prev.informative[off + bandStart + i + d]) continue
      informative++
      if (next.hash[off + bandStart + i] === prev.hash[off + bandStart + i + d]) matches++
    }
    if (informative < MIN_INFORMATIVE_OVERLAP) continue
    const score = matches / informative
    if (score >= MIN_OVERLAP_SCORE && (!best || score > best.score)) {
      best = { d, score }
      if (score === 1) break // o menor deslocamento perfeito é o certo
    }
  }
  return best ? best.d : null
}

/**
 * Compara dois quadros seguidos. null quando a faixa que rola não casa em deslocamento
 * nenhum (rolou mais que a altura visível, ou o conteúdo mudou demais entre as fotos).
 *
 * O topo e a base fixos são as linhas iguais por inteiro nas duas fotos. No meio, cada
 * faixa vertical vota no deslocamento que a casa; vale o mais votado, desde que tenha ao
 * menos metade dos votos das faixas que têm conteúdo.
 */
export function findOverlap(prev: RowSignatures, next: RowSignatures): Overlap | null {
  const h = prev.height
  if (h === 0 || next.height !== h || next.strips !== prev.strips) return null

  let top = 0
  while (top < h && rowEqual(prev, next, top)) top++
  if (top === h) return { identical: true, top: h, bottom: 0, shift: 0, score: 1 }
  let bottom = 0
  while (bottom < h - top && rowEqual(prev, next, h - 1 - bottom)) bottom++

  const bandLen = h - top - bottom
  const votes = new Map<number, number>()
  let voters = 0
  for (let strip = 0; strip < prev.strips; strip++) {
    const d = stripShift(prev, next, strip, top, bandLen)
    if (d === null) continue
    voters++
    votes.set(d, (votes.get(d) ?? 0) + 1)
  }
  if (voters === 0) return null
  let shift = 0
  let count = 0
  for (const [d, n] of votes) if (n > count || (n === count && d < shift)) [shift, count] = [d, n]
  if (count * 2 < voters) return null
  return { identical: false, top, bottom, shift, score: count / voters }
}

export type PushResult = 'added' | 'end' | 'nomatch' | 'limit'

interface Segment {
  frame: Frame
  from: number
  to: number
}

/** Acumula quadros e monta a imagem emendada. */
export class Stitcher {
  private readonly first: Frame
  private last: Frame
  private lastSig: RowSignatures
  private segments: Segment[] = []
  private footer = 0
  private total = 0
  /** Quanto o último quadro aceito rolou, e a altura da faixa que rola (0 antes do 1º). */
  lastShift = 0
  bandHeight = 0
  readonly maxHeight: number

  constructor(first: Frame, maxHeight = 20000) {
    this.first = first
    this.last = first
    this.lastSig = rowSignatures(first)
    this.maxHeight = maxHeight
  }

  /** Altura que a imagem teria agora. */
  get height(): number {
    return this.segments.length === 0 ? this.first.height : this.total + this.footer
  }

  /** Quantos quadros entraram na imagem (o primeiro conta). */
  get frames(): number {
    return this.segments.length === 0 ? 1 : this.segments.length
  }

  push(next: Frame): PushResult {
    if (next.width !== this.first.width || next.height !== this.first.height) return 'nomatch'
    const sig = rowSignatures(next)
    const ov = findOverlap(this.lastSig, sig)
    if (!ov) return 'nomatch'
    if (ov.identical) return 'end'

    const h = next.height
    if (this.segments.length === 0) {
      this.add({ frame: this.first, from: 0, to: h - ov.bottom })
    }
    this.add({ frame: next, from: h - ov.bottom - ov.shift, to: h - ov.bottom })
    this.footer = ov.bottom
    this.lastShift = ov.shift
    this.bandHeight = h - ov.top - ov.bottom
    this.last = next
    this.lastSig = sig
    return this.height >= this.maxHeight ? 'limit' : 'added'
  }

  /** A imagem emendada (o rodapé do último quadro no fim), cortada em `maxHeight`. */
  result(): Frame {
    if (this.segments.length === 0) return this.first
    const all = [...this.segments, { frame: this.last, from: this.last.height - this.footer, to: this.last.height }]
    const width = this.first.width
    const stride = width * 4
    const height = Math.min(this.maxHeight, all.reduce((n, s) => n + (s.to - s.from), 0))
    const data = new Uint8Array(height * stride)
    let y = 0
    for (const s of all) {
      for (let r = s.from; r < s.to && y < height; r++, y++) {
        data.set(s.frame.data.subarray(r * stride, (r + 1) * stride), y * stride)
      }
    }
    return { data, width, height }
  }

  private add(s: Segment): void {
    this.segments.push(s)
    this.total += s.to - s.from
  }
}

/** Dois quadros iguais (para esperar a tela parar de animar entre rolagens). */
export function framesEqual(a: Frame, b: Frame): boolean {
  if (a.width !== b.width || a.height !== b.height || a.data.length !== b.data.length) return false
  for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false
  return true
}
