import type { AppSettings, FieldErrors } from './types'

export interface BeautifyOptions {
  enabled: boolean
  background: string
  /** % da menor dimensão da captura (0–20). */
  padding: number
  rounded: boolean
  shadow: boolean
  /** Id de OUTPUT_SIZES (0016): `auto` mantém o tamanho da captura + margem. */
  outputSize: string
}

/** Tamanho final da imagem embelezada (0016). 0 × 0 = automático. */
export interface OutputSize {
  id: string
  label: string
  width: number
  height: number
}

export const OUTPUT_SIZES: OutputSize[] = [
  { id: 'auto', label: 'Automático', width: 0, height: 0 },
  { id: 'og', label: 'Link 1200×630', width: 1200, height: 630 },
  { id: 'square', label: 'Quadrado 1080×1080', width: 1080, height: 1080 },
  { id: 'wide', label: '16:9 1920×1080', width: 1920, height: 1080 },
  { id: 'story', label: 'Story 1080×1920', width: 1080, height: 1920 }
]

export const DEFAULT_OUTPUT_SIZE = 'auto'

/** Uma combinação de acabamento salva com nome (0016). */
export interface BeautifyPreset {
  name: string
  background: string
  padding: number
  rounded: boolean
  shadow: boolean
  outputSize: string
}

export const MAX_PRESETS = 12
export const MAX_PRESET_NAME = 40

export interface BackgroundPreset {
  id: string
  label: string
  type: 'none' | 'solid' | 'gradient'
  /** Vazio para `none`; 1 cor para `solid`; 2 para `gradient`. */
  colors: string[]
}

export interface BeautifyShadow {
  blur: number
  offsetY: number
  color: string
}

export interface BeautifyLayout {
  padding: number
  radius: number
  shadow: BeautifyShadow | null
  /** Tamanho final do canvas. */
  width: number
  height: number
  /** Onde a captura é desenhada dentro dele (0016: num tamanho fixo ela é escalada e centralizada). */
  image: { x: number; y: number; width: number; height: number }
}

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  { id: 'none', label: 'Nenhum (transparente)', type: 'none', colors: [] },
  { id: 'graphite', label: 'Grafite', type: 'solid', colors: ['#18181b'] },
  { id: 'paper', label: 'Papel', type: 'solid', colors: ['#f4f4f5'] },
  { id: 'sunset', label: 'Pôr do sol', type: 'gradient', colors: ['#ff7a18', '#af002d'] },
  { id: 'ocean', label: 'Oceano', type: 'gradient', colors: ['#2e3192', '#1bffff'] },
  { id: 'forest', label: 'Floresta', type: 'gradient', colors: ['#11998e', '#38ef7d'] },
  { id: 'violet', label: 'Violeta', type: 'gradient', colors: ['#654ea3', '#eaafc8'] }
]

export const DEFAULT_BACKGROUND_ID = 'graphite'

export const MIN_PADDING_PCT = 0
export const MAX_PADDING_PCT = 20

/** Proporções do acabamento — todas relativas à menor dimensão (RN-17). */
const RADIUS_FACTOR = 0.025
const MIN_RADIUS = 6
const MAX_RADIUS = 48
const SHADOW_BLUR_FACTOR = 0.5
const SHADOW_OFFSET_FACTOR = 0.18
const SHADOW_COLOR = 'rgba(0, 0, 0, 0.35)'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/** Preset por id; id desconhecido cai no padrão em vez de lançar. */
export function resolveBackground(id: string): BackgroundPreset {
  return (
    BACKGROUND_PRESETS.find((p) => p.id === id) ??
    BACKGROUND_PRESETS.find((p) => p.id === DEFAULT_BACKGROUND_ID)!
  )
}

export function isKnownBackground(id: string): boolean {
  return BACKGROUND_PRESETS.some((p) => p.id === id)
}

/**
 * Preset que pinta o fundo da página no PDF (0010), ou null quando não há o que pintar:
 * id ausente, desconhecido ou transparente. Aceita `unknown` porque o id vem do renderer.
 */
export function pageBackground(id: unknown): BackgroundPreset | null {
  if (typeof id !== 'string') return null
  const preset = BACKGROUND_PRESETS.find((p) => p.id === id)
  return preset && preset.type !== 'none' ? preset : null
}

/** Opções de embelezamento derivadas das settings persistidas. */
export function beautifyFromSettings(settings: AppSettings): BeautifyOptions {
  return {
    enabled: settings.beautifyEnabled,
    background: settings.beautifyBackground,
    padding: settings.beautifyPadding,
    rounded: settings.beautifyRounded,
    shadow: settings.beautifyShadow,
    outputSize: settings.beautifyOutputSize
  }
}

/** Tamanho por id; desconhecido vira automático. */
export function resolveOutputSize(id: unknown): OutputSize {
  return OUTPUT_SIZES.find((o) => o.id === id) ?? OUTPUT_SIZES[0]
}

export function isKnownOutputSize(id: unknown): boolean {
  return OUTPUT_SIZES.some((o) => o.id === id)
}

function isPreset(v: unknown): v is BeautifyPreset {
  if (!v || typeof v !== 'object') return false
  const p = v as Record<string, unknown>
  return (
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    p.name.trim().length <= MAX_PRESET_NAME &&
    typeof p.background === 'string' &&
    isKnownBackground(p.background) &&
    Number.isInteger(p.padding) &&
    (p.padding as number) >= MIN_PADDING_PCT &&
    (p.padding as number) <= MAX_PADDING_PCT &&
    typeof p.rounded === 'boolean' &&
    typeof p.shadow === 'boolean' &&
    isKnownOutputSize(p.outputSize)
  )
}

/**
 * Presets lidos do settings.json: descarta o que não é preset válido, repetidos (pelo nome,
 * sem diferenciar maiúsculas) e o que passar do limite. Nunca lança: o arquivo pode ter sido
 * editado à mão.
 */
export function sanitizePresets(value: unknown): BeautifyPreset[] {
  if (!Array.isArray(value)) return []
  const out: BeautifyPreset[] = []
  const seen = new Set<string>()
  for (const v of value) {
    if (!isPreset(v)) continue
    const name = v.name.trim()
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      name,
      background: v.background,
      padding: v.padding,
      rounded: v.rounded,
      shadow: v.shadow,
      outputSize: v.outputSize
    })
    if (out.length >= MAX_PRESETS) break
  }
  return out
}

/** O acabamento atual como preset com nome. */
export function presetFromOptions(name: string, opts: BeautifyOptions): BeautifyPreset {
  return {
    name: name.trim().slice(0, MAX_PRESET_NAME),
    background: opts.background,
    padding: opts.padding,
    rounded: opts.rounded,
    shadow: opts.shadow,
    outputSize: opts.outputSize
  }
}

/** Salva ou substitui (mesmo nome) no fim da lista, respeitando o limite (sai o mais antigo). */
export function upsertPreset(list: BeautifyPreset[], preset: BeautifyPreset): BeautifyPreset[] {
  const key = preset.name.trim().toLowerCase()
  const rest = list.filter((p) => p.name.trim().toLowerCase() !== key)
  return [...rest, preset].slice(-MAX_PRESETS)
}

export function removePreset(list: BeautifyPreset[], name: string): BeautifyPreset[] {
  const key = name.trim().toLowerCase()
  return list.filter((p) => p.name.trim().toLowerCase() !== key)
}

/** Aplicar um preset liga o acabamento: quem escolhe um preset quer o resultado dele. */
export function applyPreset(opts: BeautifyOptions, preset: BeautifyPreset): BeautifyOptions {
  return {
    ...opts,
    enabled: true,
    background: preset.background,
    padding: preset.padding,
    rounded: preset.rounded,
    shadow: preset.shadow,
    outputSize: preset.outputSize
  }
}

/** Mesmo acabamento que o preset (para marcar o chip ativo). */
export function matchesPreset(opts: BeautifyOptions, preset: BeautifyPreset): boolean {
  return (
    opts.background === preset.background &&
    opts.padding === preset.padding &&
    opts.rounded === preset.rounded &&
    opts.shadow === preset.shadow &&
    opts.outputSize === preset.outputSize
  )
}

/** Ampliação máxima da captura num tamanho fixo: além disso o texto borra. */
export const MAX_OUTPUT_UPSCALE = 2

/**
 * Geometria do acabamento para uma captura de `inner`.
 *
 * Tudo é proporcional à menor dimensão (RN-17): um print de 300 px e outro de 3000 px
 * recebem acabamentos visualmente equivalentes.
 */
export function computeBeautifyLayout(
  inner: { width: number; height: number },
  opts: Pick<BeautifyOptions, 'padding' | 'rounded' | 'shadow'> & { outputSize?: string }
): BeautifyLayout {
  const natural = naturalLayout(inner, opts)
  const target = resolveOutputSize(opts.outputSize ?? DEFAULT_OUTPUT_SIZE)
  if (target.width === 0) return natural

  // 0016: tamanho fixo. O bloco inteiro (captura + margem + sombra) é escalado para caber,
  // sem distorcer e sem ampliar mais que MAX_OUTPUT_UPSCALE, e fica centralizado; o fundo
  // preenche o resto do canvas.
  const s = Math.min(
    target.width / natural.width,
    target.height / natural.height,
    MAX_OUTPUT_UPSCALE
  )
  const blockW = natural.width * s
  const blockH = natural.height * s
  const offsetX = (target.width - blockW) / 2
  const offsetY = (target.height - blockH) / 2
  return {
    padding: Math.round(natural.padding * s),
    radius: Math.round(natural.radius * s),
    shadow: natural.shadow
      ? {
          blur: Math.round(natural.shadow.blur * s),
          offsetY: Math.round(natural.shadow.offsetY * s),
          color: natural.shadow.color
        }
      : null,
    width: target.width,
    height: target.height,
    image: {
      x: Math.round(offsetX + natural.padding * s),
      y: Math.round(offsetY + natural.padding * s),
      width: Math.round(inner.width * s),
      height: Math.round(inner.height * s)
    }
  }
}

function naturalLayout(
  inner: { width: number; height: number },
  opts: Pick<BeautifyOptions, 'padding' | 'rounded' | 'shadow'>
): BeautifyLayout {
  const base = Math.min(inner.width, inner.height)
  const pct = clamp(opts.padding, MIN_PADDING_PCT, MAX_PADDING_PCT)
  const padding = Math.round((base * pct) / 100)
  const radius = opts.rounded ? clamp(Math.round(base * RADIUS_FACTOR), MIN_RADIUS, MAX_RADIUS) : 0

  // Sem margem não há onde a sombra aparecer — desenhá-la só produziria um artefato
  // recortado na borda do canvas.
  const shadow =
    opts.shadow && padding > 0
      ? {
          blur: Math.round(padding * SHADOW_BLUR_FACTOR),
          offsetY: Math.round(padding * SHADOW_OFFSET_FACTOR),
          color: SHADOW_COLOR
        }
      : null

  return {
    padding,
    radius,
    shadow,
    width: inner.width + padding * 2,
    height: inner.height + padding * 2,
    image: { x: padding, y: padding, width: inner.width, height: inner.height }
  }
}

/**
 * RN-18: JPG não tem canal alfa — fundo transparente viraria preto.
 * Com acabamento ligado e fundo `none`, a exportação é forçada a PNG.
 */
export function pickExportFormat(
  format: 'png' | 'jpg',
  opts: Pick<BeautifyOptions, 'enabled' | 'background'>
): 'png' | 'jpg' {
  if (opts.enabled && resolveBackground(opts.background).type === 'none') return 'png'
  return format
}

/** Valida os campos de embelezamento de um parcial de settings. */
export function validateBeautify(partial: Partial<AppSettings>): FieldErrors {
  const errors: FieldErrors = {}

  if (partial.beautifyBackground !== undefined && !isKnownBackground(partial.beautifyBackground)) {
    errors.beautifyBackground = 'Fundo desconhecido'
  }
  if (partial.beautifyOutputSize !== undefined && !isKnownOutputSize(partial.beautifyOutputSize)) {
    errors.beautifyOutputSize = 'Tamanho desconhecido'
  }
  if (partial.beautifyPresets !== undefined) {
    const list = partial.beautifyPresets
    if (!Array.isArray(list) || list.length > MAX_PRESETS || sanitizePresets(list).length !== list.length) {
      errors.beautifyPresets = `Presets inválidos (até ${MAX_PRESETS}, nomes únicos de até ${MAX_PRESET_NAME} caracteres)`
    }
  }
  if (partial.beautifyPadding !== undefined) {
    const p = partial.beautifyPadding
    if (!Number.isInteger(p) || p < MIN_PADDING_PCT || p > MAX_PADDING_PCT) {
      errors.beautifyPadding = `Margem deve ser um inteiro entre ${MIN_PADDING_PCT} e ${MAX_PADDING_PCT}`
    }
  }

  return errors
}
