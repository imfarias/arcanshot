import { describe, expect, it } from 'vitest'
import {
  colorFormats,
  contrastRatio,
  formatRatio,
  parseHex,
  rgbToHsl,
  toHex,
  wcag
} from '@shared/color'
import {
  MAX_OUTPUT_UPSCALE,
  MAX_PRESETS,
  applyPreset,
  computeBeautifyLayout,
  matchesPreset,
  presetFromOptions,
  removePreset,
  resolveOutputSize,
  sanitizePresets,
  upsertPreset,
  validateBeautify
} from '@shared/beautify'
import type { BeautifyOptions, BeautifyPreset } from '@shared/beautify'
import {
  CURVE_BOW,
  calloutShape,
  curveControl,
  magnifyPlacement,
  quadPoint,
  rulerLabel
} from '@shared/annotationGeometry'
import { defaultSettings, mergeSettings, validateSettings } from '@shared/settings'
import { PIN_MIN_SIDE, nextOpacity, pinBounds, zoomBounds } from '../../src/main/pinLayout'

// ---------------------------------------------------------------------------
// 0014 — cores
// ---------------------------------------------------------------------------
describe('color (0014)', () => {
  it('CT-CO-01: lê hex curto e longo, recusa o que não é hex', () => {
    expect(parseHex('#2563eb')).toEqual({ r: 37, g: 99, b: 235 })
    expect(parseHex('fff')).toEqual({ r: 255, g: 255, b: 255 })
    expect(parseHex('#12345')).toBeNull()
    expect(parseHex('azul')).toBeNull()
  })

  it('CT-CO-02: os três formatos para copiar', () => {
    expect(colorFormats('#2563eb')).toEqual({
      hex: '#2563EB',
      rgb: 'rgb(37, 99, 235)',
      hsl: 'hsl(221, 83%, 53%)'
    })
    expect(colorFormats('nada')).toBeNull()
  })

  it('CT-CO-03: HSL de cinzas e de cores puras', () => {
    expect(rgbToHsl({ r: 128, g: 128, b: 128 })).toEqual({ h: 0, s: 0, l: 50 })
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 })
    expect(rgbToHsl({ r: 0, g: 255, b: 0 })).toEqual({ h: 120, s: 100, l: 50 })
    expect(toHex({ r: 0, g: 0, b: 255 })).toBe('#0000FF')
  })

  it('CT-CO-04: contraste conhecido: preto × branco = 21, cor × ela mesma = 1, ordem não importa', () => {
    const black = { r: 0, g: 0, b: 0 }
    const white = { r: 255, g: 255, b: 255 }
    expect(contrastRatio(black, white)).toBeCloseTo(21, 5)
    expect(contrastRatio(white, black)).toBeCloseTo(21, 5)
    expect(contrastRatio(white, white)).toBe(1)
  })

  it('CT-CO-05: níveis WCAG e arredondamento para baixo (4,49 não vira AA)', () => {
    const r = wcag(parseHex('#767676')!, parseHex('#ffffff')!) // 4,54:1, o cinza mínimo do AA
    expect(r.ratio).toBe(4.54)
    expect(r).toMatchObject({ aaNormal: true, aaLarge: true, aaaNormal: false, aaaLarge: true })
    const low = wcag(parseHex('#777777')!, parseHex('#ffffff')!) // 4,47:1
    expect(low.aaNormal).toBe(false)
    expect(low.aaLarge).toBe(true)
    expect(formatRatio(4.54)).toBe('4,54:1')
  })
})

// ---------------------------------------------------------------------------
// 0016 — presets e tamanho de saída
// ---------------------------------------------------------------------------
const OPTS: BeautifyOptions = {
  enabled: true,
  background: 'violet',
  padding: 10,
  rounded: true,
  shadow: true,
  outputSize: 'auto'
}

describe('beautify: tamanho de saída (0016)', () => {
  it('CT-BO-01: automático mantém o comportamento anterior (captura + margem)', () => {
    const l = computeBeautifyLayout({ width: 800, height: 400 }, OPTS)
    expect(l).toMatchObject({ width: 880, height: 480, image: { x: 40, y: 40, width: 800, height: 400 } })
  })

  it('CT-BO-02: tamanho fixo: canvas exato, captura centralizada e sem distorcer', () => {
    const l = computeBeautifyLayout({ width: 800, height: 400 }, { ...OPTS, outputSize: 'og' })
    expect(l.width).toBe(1200)
    expect(l.height).toBe(630)
    expect(l.image.width / l.image.height).toBeCloseTo(2, 2)
    // centralizada: sobra igual dos dois lados
    expect(l.image.x).toBe(1200 - l.image.x - l.image.width)
    expect(Math.abs(l.image.y - (630 - l.image.y - l.image.height))).toBeLessThanOrEqual(1)
  })

  it('CT-BO-03: captura pequena num tamanho grande não amplia mais que 2×', () => {
    const l = computeBeautifyLayout({ width: 200, height: 100 }, { ...OPTS, padding: 0, outputSize: 'wide' })
    expect(l.image.width).toBe(200 * MAX_OUTPUT_UPSCALE)
    expect(l.width).toBe(1920)
  })

  it('CT-BO-04: id desconhecido cai em automático', () => {
    expect(resolveOutputSize('xpto').id).toBe('auto')
    const l = computeBeautifyLayout({ width: 100, height: 100 }, { ...OPTS, padding: 0, outputSize: 'xpto' })
    expect(l.width).toBe(100)
  })
})

describe('beautify: presets (0016)', () => {
  const p = (name: string, extra: Partial<BeautifyPreset> = {}): BeautifyPreset => ({
    ...presetFromOptions(name, OPTS),
    ...extra
  })

  it('CT-BP-01: sanitize descarta inválidos, repetidos e o excesso', () => {
    const list = sanitizePresets([
      p('LinkedIn'),
      { ...p('Sem fundo válido'), background: 'arco-iris' },
      p('linkedin'), // repetido (sem diferenciar maiúsculas)
      'lixo',
      { ...p('Margem inválida'), padding: 99 },
      { ...p(''), name: '   ' }
    ])
    expect(list.map((x) => x.name)).toEqual(['LinkedIn'])
    expect(sanitizePresets('não é lista')).toEqual([])
    const many = Array.from({ length: 20 }, (_, i) => p(`P${i}`))
    expect(sanitizePresets(many)).toHaveLength(MAX_PRESETS)
  })

  it('CT-BP-02: salvar com o mesmo nome substitui; o limite descarta o mais antigo', () => {
    let list = upsertPreset([], p('Doc'))
    list = upsertPreset(list, p('Post', { padding: 4 }))
    list = upsertPreset(list, p('doc', { padding: 0 }))
    expect(list.map((x) => [x.name, x.padding])).toEqual([
      ['Post', 4],
      ['doc', 0]
    ])
    let full: BeautifyPreset[] = []
    for (let i = 0; i < MAX_PRESETS + 2; i++) full = upsertPreset(full, p(`P${i}`))
    expect(full).toHaveLength(MAX_PRESETS)
    expect(full[0].name).toBe('P2')
  })

  it('CT-BP-03: aplicar liga o acabamento e copia tudo do preset; matches reconhece', () => {
    const preset = p('Story', { background: 'ocean', padding: 6, rounded: false, shadow: false, outputSize: 'story' })
    const applied = applyPreset({ ...OPTS, enabled: false }, preset)
    expect(applied).toEqual({ enabled: true, background: 'ocean', padding: 6, rounded: false, shadow: false, outputSize: 'story' })
    expect(matchesPreset(applied, preset)).toBe(true)
    expect(matchesPreset(OPTS, preset)).toBe(false)
    expect(removePreset([preset, p('Outro')], 'STORY').map((x) => x.name)).toEqual(['Outro'])
  })

  it('CT-BP-04: validação dos campos novos', () => {
    expect(validateBeautify({ beautifyOutputSize: 'og' })).toEqual({})
    expect(validateBeautify({ beautifyOutputSize: 'gigante' }).beautifyOutputSize).toBeTruthy()
    expect(validateBeautify({ beautifyPresets: [p('A'), p('B')] })).toEqual({})
    expect(validateBeautify({ beautifyPresets: [p('A'), p('a')] }).beautifyPresets).toBeTruthy()
  })

  it('CT-BP-05: settings.json antigo ganha os campos; lixo nos presets é filtrado no merge', () => {
    const base = defaultSettings('C:\\P')
    expect(base.beautifyOutputSize).toBe('auto')
    expect(base.beautifyPresets).toEqual([])
    const merged = mergeSettings(base, { beautifyPresets: [p('Ok'), { nome: 'errado' }] })
    expect(merged.beautifyPresets.map((x) => x.name)).toEqual(['Ok'])
    expect(mergeSettings(base, { beautifyPresets: { a: 1 } }).beautifyPresets).toEqual([])
  })
})

// ---------------------------------------------------------------------------
// 0013 — atalho da janela ativa
// ---------------------------------------------------------------------------
describe('settings: atalho da janela ativa (0013)', () => {
  it('CT-JA-01: nasce como Alt+PrintScreen', () => {
    expect(defaultSettings('C:\\P').hotkeyWindow).toBe('Alt+PrintScreen')
  })

  it('CT-JA-02: vazio e duplicado com outro atalho são recusados', () => {
    expect(validateSettings({ hotkeyWindow: '  ' }).hotkeyWindow).toBeTruthy()
    const dup = validateSettings({ hotkeyArea: 'PrintScreen', hotkeyWindow: 'printscreen' })
    expect(dup.hotkeyWindow).toBeTruthy()
    expect(validateSettings({ hotkeyArea: 'PrintScreen', hotkeyWindow: 'Alt+PrintScreen' })).toEqual({})
  })
})

// ---------------------------------------------------------------------------
// 0017 — geometria das ferramentas
// ---------------------------------------------------------------------------
describe('annotationGeometry (0017)', () => {
  it('CT-AG-01: a curva sai para cima num arrasto da esquerda para a direita, na altura certa', () => {
    const c = curveControl({ x: 0, y: 100 }, { x: 200, y: 100 })
    expect(c.x).toBeCloseTo(100)
    expect(c.y).toBeCloseTo(100 - 200 * CURVE_BOW)
    expect(curveControl({ x: 5, y: 5 }, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 })
    expect(quadPoint({ x: 0, y: 0 }, { x: 50, y: 100 }, { x: 100, y: 0 }, 0.5)).toEqual({ x: 50, y: 50 })
  })

  it('CT-AG-02: rótulo da régua: reta simples só o comprimento; diagonal também largura × altura', () => {
    expect(rulerLabel({ x: 10, y: 10 }, { x: 250, y: 10 })).toBe('240 px')
    expect(rulerLabel({ x: 0, y: 0 }, { x: 240, y: 70 })).toBe('250 px · 240 × 70')
  })

  it('CT-AG-03: a lupa vai para a direita quando cabe; senão para a esquerda; o raio cobre a região ampliada', () => {
    const bounds = { x: 0, y: 0, width: 1000, height: 600 }
    const right = magnifyPlacement({ x: 100, y: 200, width: 80, height: 40 }, 2, bounds)
    expect(right.radius).toBe(80)
    expect(right.center.x).toBeGreaterThan(180)
    const left = magnifyPlacement({ x: 850, y: 200, width: 80, height: 40 }, 2, bounds)
    expect(left.center.x).toBeLessThan(850)
    // nunca sai da imagem
    const tight = magnifyPlacement({ x: 0, y: 0, width: 400, height: 400 }, 2, { x: 0, y: 0, width: 500, height: 500 })
    expect(tight.center.x).toBeGreaterThanOrEqual(0)
  })

  it('CT-AG-04: balão: a ponta sai do lado mais próximo do ponto apontado; dentro da caixa, sem ponta', () => {
    const below = calloutShape({ x: 60, y: 200 }, { x: 20, y: 40 }, { width: 100, height: 20 }, 8)
    expect(below.box).toEqual({ x: 20, y: 40, width: 116, height: 36 })
    expect(below.tail![0].y).toBe(76) // base na borda de baixo
    expect(below.tail![1]).toEqual({ x: 60, y: 200 })
    const side = calloutShape({ x: 400, y: 50 }, { x: 20, y: 40 }, { width: 100, height: 20 }, 8)
    expect(side.tail![0].x).toBe(136) // base na borda direita
    expect(calloutShape({ x: 30, y: 50 }, { x: 20, y: 40 }, { width: 100, height: 20 }, 8).tail).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// 0015 — janela fixada
// ---------------------------------------------------------------------------
describe('pinLayout (0015)', () => {
  const work = { x: 0, y: 0, width: 1920, height: 1040 }

  it('CT-PN-01: abre no lugar da seleção, no tamanho em DIP', () => {
    expect(pinBounds({ width: 800, height: 600 }, 2, work, { x: 100, y: 50, width: 400, height: 300 })).toEqual({
      x: 100,
      y: 50,
      width: 400,
      height: 300
    })
  })

  it('CT-PN-02: imagem maior que a tela é reduzida para 90% e fica dentro da área útil', () => {
    const b = pinBounds({ width: 4000, height: 1000 }, 1, work)
    expect(b.width).toBeLessThanOrEqual(1920 * 0.9)
    expect(b.width / b.height).toBeCloseTo(4, 1)
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(1920)
  })

  it('CT-PN-03: âncora fora da tela é puxada para dentro', () => {
    const b = pinBounds({ width: 400, height: 300 }, 1, work, { x: 1800, y: 900, width: 400, height: 300 })
    expect(b.x + b.width).toBeLessThanOrEqual(1920)
    expect(b.y + b.height).toBeLessThanOrEqual(1040)
  })

  it('CT-PN-04: zoom mantém proporção e centro, com limites', () => {
    const b = { x: 100, y: 100, width: 400, height: 200 }
    const area = { x: 0, y: 0, width: 1920, height: 1040 }
    const bigger = zoomBounds(b, 1.5, area)
    expect(bigger).toEqual({ x: 0, y: 50, width: 600, height: 300 })
    const tiny = zoomBounds(b, 0.01, area)
    expect(Math.min(tiny.width, tiny.height)).toBeGreaterThanOrEqual(PIN_MIN_SIDE - 1)
    const huge = zoomBounds(b, 50, area)
    expect(huge.width).toBeLessThanOrEqual(1920)
    expect(huge.height).toBeLessThanOrEqual(1040)
    expect(zoomBounds(b, Number.NaN, area)).toEqual(b)
  })

  it('CT-PN-06: o zoom perto da borda não empurra a janela para fora da tela', () => {
    const area = { x: 0, y: 0, width: 1920, height: 1040 }
    const z = zoomBounds({ x: 10, y: 20, width: 760, height: 190 }, 1.5, area)
    expect(z.x).toBe(0)
    expect(z.y).toBeGreaterThanOrEqual(0)
    expect(z.width).toBe(1140)
  })

  it('CT-PN-05: opacidade percorre 100% → 70% → 40% → 100%', () => {
    expect(nextOpacity(1)).toBe(0.7)
    expect(nextOpacity(0.7)).toBe(0.4)
    expect(nextOpacity(0.4)).toBe(1)
    expect(nextOpacity(0.55)).toBe(1)
  })
})
