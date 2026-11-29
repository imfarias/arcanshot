import { describe, expect, it } from 'vitest'
import { Stitcher, findOverlap, framesEqual, rowSignatures } from '@shared/stitch'
import type { Frame } from '@shared/stitch'

const W = 40

/** Gerador determinístico (mulberry32): as "páginas" de teste são sempre as mesmas. */
function rng(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Linhas de 4 bytes/pixel. `blank` marca linhas lisas (sem conteúdo), como um espaço em branco. */
function makeRows(count: number, seed: number, blank: (i: number) => boolean = () => false): Uint8Array[] {
  const r = rng(seed)
  return Array.from({ length: count }, (_, i) => {
    const row = new Uint8Array(W * 4)
    const color = blank(i) ? [250, 250, 250] : null
    for (let x = 0; x < W; x++) {
      row[x * 4] = color ? color[0] : Math.floor(r() * 256)
      row[x * 4 + 1] = color ? color[1] : Math.floor(r() * 256)
      row[x * 4 + 2] = color ? color[2] : Math.floor(r() * 256)
      row[x * 4 + 3] = 255
    }
    return row
  })
}

function frameOf(rows: Uint8Array[]): Frame {
  const data = new Uint8Array(rows.length * W * 4)
  rows.forEach((row, i) => data.set(row, i * W * 4))
  return { data, width: W, height: rows.length }
}

/** Uma página com cabeçalho e rodapé fixos vista por uma janela de `band` linhas. */
function scenario(opts: { page: number; band: number; header: number; footer: number; step: number; blank?: (i: number) => boolean }) {
  const header = makeRows(opts.header, 1)
  const footer = makeRows(opts.footer, 2)
  const page = makeRows(opts.page, 3, opts.blank)
  const view = (pos: number): Frame => frameOf([...header, ...page.slice(pos, pos + opts.band), ...footer])
  const max = opts.page - opts.band
  const positions: number[] = []
  for (let p = 0; p < max; p += opts.step) positions.push(p)
  positions.push(max)
  const expected = frameOf([...header, ...page, ...footer])
  return { view, positions, expected }
}

describe('stitch (0018)', () => {
  it('CT-ST-01: com cabeçalho e rodapé fixos, a emenda reconstrói a página inteira', () => {
    const { view, positions, expected } = scenario({ page: 600, band: 170, header: 20, footer: 10, step: 70 })
    const s = new Stitcher(view(positions[0]))
    for (const p of positions.slice(1)) expect(s.push(view(p))).toBe('added')
    expect(s.push(view(positions[positions.length - 1]))).toBe('end') // rolou e nada mudou: fim

    const out = s.result()
    expect(out.height).toBe(expected.height)
    expect(framesEqual(out, expected)).toBe(true)
  })

  it('CT-ST-02: página com trechos em branco (linhas lisas) ainda emenda certo', () => {
    const blank = (i: number): boolean => (i >= 200 && i < 240) || (i >= 400 && i < 420)
    const { view, positions, expected } = scenario({ page: 640, band: 180, header: 0, footer: 0, step: 60, blank })
    const s = new Stitcher(view(0))
    for (const p of positions.slice(1)) expect(s.push(view(p))).toBe('added')
    expect(framesEqual(s.result(), expected)).toBe(true)
  })

  it('CT-ST-03: o último passo menor que os outros (fim da página) também entra', () => {
    const { view, expected } = scenario({ page: 300, band: 150, header: 12, footer: 0, step: 100 })
    const s = new Stitcher(view(0))
    expect(s.push(view(100))).toBe('added')
    expect(s.push(view(150))).toBe('added') // só 50 linhas novas
    expect(framesEqual(s.result(), expected)).toBe(true)
  })

  it('CT-ST-04: rolou mais que a altura visível (sem sobreposição) devolve "nomatch"', () => {
    const { view } = scenario({ page: 800, band: 150, header: 0, footer: 0, step: 50 })
    const s = new Stitcher(view(0))
    expect(s.push(view(400))).toBe('nomatch')
    expect(s.frames).toBe(1)
  })

  it('CT-ST-05: quadros idênticos logo de cara (nada rola) devolvem "end" e o resultado é o próprio quadro', () => {
    const { view } = scenario({ page: 400, band: 150, header: 0, footer: 0, step: 50 })
    const s = new Stitcher(view(0))
    expect(s.push(view(0))).toBe('end')
    expect(framesEqual(s.result(), view(0))).toBe(true)
  })

  it('CT-ST-06: passa do limite de altura → "limit" e o resultado é cortado nele', () => {
    const { view, positions } = scenario({ page: 900, band: 150, header: 0, footer: 0, step: 80 })
    const s = new Stitcher(view(0), 400)
    let r = 'added'
    for (const p of positions.slice(1)) {
      r = s.push(view(p))
      if (r !== 'added') break
    }
    expect(r).toBe('limit')
    expect(s.result().height).toBe(400)
  })

  it('CT-ST-07: quadro de outro tamanho não é emendado', () => {
    const { view } = scenario({ page: 400, band: 150, header: 0, footer: 0, step: 50 })
    const s = new Stitcher(view(0))
    expect(s.push(frameOf(makeRows(120, 9)))).toBe('nomatch')
  })

  it('CT-ST-08: findOverlap mede topo, base e deslocamento', () => {
    const { view } = scenario({ page: 500, band: 160, header: 15, footer: 8, step: 50 })
    const ov = findOverlap(rowSignatures(view(0)), rowSignatures(view(45)))
    expect(ov).toMatchObject({ identical: false, top: 15, bottom: 8, shift: 45 })
    expect(ov!.score).toBe(1)
  })

  it('CT-ST-09: página toda lisa não casa (não há como saber quanto rolou)', () => {
    const blankAll = (): boolean => true
    const { view } = scenario({ page: 400, band: 150, header: 0, footer: 0, step: 50, blank: blankAll })
    expect(findOverlap(rowSignatures(view(0)), rowSignatures(view(50)))).toMatchObject({ identical: true })
  })

  it('CT-ST-10: rowSignatures marca linhas lisas como sem conteúdo', () => {
    const f = frameOf(makeRows(4, 5, (i) => i % 2 === 0))
    expect(Array.from(rowSignatures(f).informative)).toEqual([0, 1, 0, 1])
  })
})

describe('stitch com barra de rolagem e muito espaço em branco (0018)', () => {
  const WIDE = 480 // 10 faixas
  const TRACK = [205, 205, 205]
  const THUMB = [90, 90, 90]

  /** Linha larga: conteúdo só nas colunas 48–240, branco no resto, barra de rolagem na direita. */
  function wideRow(content: Uint8Array | null, thumb: boolean): Uint8Array {
    const row = new Uint8Array(WIDE * 4).fill(255)
    if (content) row.set(content.subarray(0, 192 * 4), 48 * 4)
    for (let x = 464; x < WIDE; x++) row.set([...(thumb ? THUMB : TRACK), 255], x * 4)
    return row
  }

  it('CT-ST-11: o polegar da barra descendo não impede a emenda (caso real que falhou)', () => {
    const band = 200
    const pageLen = 700
    const header = Array.from({ length: 20 }, () => new Uint8Array(WIDE * 4).fill(30))
    // conteúdo com 192 px úteis por linha (reaproveita o gerador com W=40 → 160 px; repete)
    const raw = makeRows(pageLen, 11)
    const page = raw.map((r) => {
      const c = new Uint8Array(192 * 4)
      for (let i = 0; i < c.length; i++) c[i] = r[i % r.length]
      return c
    })
    const max = pageLen - band
    const view = (pos: number): Frame => {
      const thumbTop = Math.round((pos / max) * (band - 30))
      const rows = [
        ...header,
        ...page.slice(pos, pos + band).map((c, i) => wideRow(c, i >= thumbTop && i < thumbTop + 30))
      ]
      const data = new Uint8Array(rows.length * WIDE * 4)
      rows.forEach((r, i) => data.set(r, i * WIDE * 4))
      return { data, width: WIDE, height: rows.length }
    }
    const s = new Stitcher(view(0))
    const positions = [90, 180, 270, 360, 450, max]
    for (const p of positions) expect(s.push(view(p))).toBe('added')
    expect(s.push(view(max))).toBe('end')

    const out = s.result()
    expect(out.height).toBe(20 + pageLen)
    // a área de conteúdo bate linha a linha com a página
    for (let y = 0; y < pageLen; y += 37) {
      const got = out.data.subarray((20 + y) * WIDE * 4 + 48 * 4, (20 + y) * WIDE * 4 + 240 * 4)
      expect(Array.from(got)).toEqual(Array.from(page[y]))
    }
  })
})
