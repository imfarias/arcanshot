import type { BeautifyPreset } from './beautify'

/** `scroll` (0018): o resultado emendado da captura com rolagem, aberto no editor. */
export type CaptureMode = 'area' | 'full' | 'all' | 'redit' | 'scroll'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface AppSettings {
  saveDir: string
  filenamePattern: string
  imageFormat: 'png' | 'jpg'
  jpgQuality: number
  hotkeyArea: string
  hotkeyFull: string
  hotkeyAll: string
  /** Captura a janela em foco (0013): abre o editor já com ela selecionada. */
  hotkeyWindow: string
  launchOnStartup: boolean
  copyOnSave: boolean
  showNotifications: boolean
  sequenceTimeoutSec: number
  /** Acabamento aplicado na exportação (feature 0008). Nasce desligado — RN-22. */
  beautifyEnabled: boolean
  /** Id de preset em `shared/beautify.ts`. */
  beautifyBackground: string
  /** Margem em % da menor dimensão da captura (0–20) — proporcional, RN-17. */
  beautifyPadding: number
  beautifyRounded: boolean
  beautifyShadow: boolean
  /** Id de OUTPUT_SIZES (0016): tamanho final da imagem embelezada. */
  beautifyOutputSize: string
  /** Combinações de acabamento salvas com nome (0016). */
  beautifyPresets: BeautifyPreset[]
  /** Ao iniciar (e a cada 24 h), confere as Releases do GitHub e avisa se há versão nova. */
  updateCheckOnStartup: boolean
  /** Baixa a versão nova em segundo plano e instala ao sair do app. */
  updateAutoInstall: boolean
  /** PDF da sequência com todas as páginas do tamanho da maior captura (0009). */
  pdfUniformSize: boolean
}

export interface DisplayInfo {
  id: number
  /** bounds em DIP (coordenadas do Electron) */
  bounds: Rect
  scaleFactor: number
}

export interface DisplayCapture {
  displayId: number
  /** bounds em DIP (coordenadas do Electron) */
  bounds: Rect
  scaleFactor: number
  /** PNG em resolução física */
  dataUrl: string
}

/** Janela aberta que dá para capturar por Ctrl+clique (0011). Retângulo em DIP do desktop. */
export interface WindowInfo extends Rect {
  title: string
}

export interface OverlayInitData {
  mode: CaptureMode
  displays: DisplayCapture[]
  settings: AppSettings
  /** Janelas abertas, de cima para baixo. Só no modo `area`; ausente se a lista não estiver disponível. */
  windows?: WindowInfo[]
  /** Seleção já feita ao abrir (0013: a janela ativa), em DIP do desktop: o editor abre direto na edição. */
  preselect?: Rect
}

export interface GalleryItem {
  index: number
  dataUrl: string
  /** Id do fundo do embelezar aplicado a esta captura; pinta a página no PDF padronizado (0010). */
  background?: string
}

/** Resultado do OCR do print (0012). O texto vai direto para o clipboard, no main. */
export type OcrResult =
  | { ok: true; chars: number; language: string }
  | { ok: false; reason: 'empty' | 'unavailable' | 'error'; error?: string }

export interface GalleryInitData {
  items: GalleryItem[]
  settings: AppSettings
}

export type ToolId =
  | 'select'
  | 'rect'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'highlight'
  | 'blur'
  | 'redact'
  | 'pencil'
  | 'text'
  | 'step'
  | 'eyedropper'
  // 0017
  | 'curve'
  | 'ruler'
  | 'callout'
  | 'magnify'

export type ShapeTool = 'rect' | 'ellipse' | 'arrow' | 'line' | 'highlight' | 'curve' | 'ruler'

export type Annotation =
  | { kind: 'shape'; tool: ShapeTool; start: Point; end: Point; color: string; strokeWidth: number }
  | { kind: 'blur'; rect: Rect }
  /** Tarja opaca: cobre a região de forma irreversível na imagem exportada (RN-11). */
  | { kind: 'redact'; rect: Rect; color: string }
  /** Traço à mão livre: sequência de pontos suavizada no render (RN-08). */
  | { kind: 'freehand'; points: Point[]; color: string; strokeWidth: number }
  | { kind: 'text'; x: number; y: number; text: string; color: string; fontSize: number }
  | { kind: 'step'; x: number; y: number; n: number; color: string }
  /** Balão com texto (0017): caixa em `at` com uma ponta apontando para `tail`. */
  | { kind: 'callout'; tail: Point; at: Point; text: string; color: string; fontSize: number }
  /** Lupa de destaque (0017): `source` ampliada `zoom` vezes num círculo centrado em `center`. */
  | { kind: 'magnify'; source: Rect; center: Point; zoom: number; color: string }

export type FieldErrors = Partial<Record<keyof AppSettings, string>>

export interface SaveResult {
  ok: boolean
  filePath?: string
  error?: string
}

export interface ArcanshotApi {
  getSettings(): Promise<AppSettings>
  saveSettings(
    partial: Partial<AppSettings>
  ): Promise<{ ok: true; settings: AppSettings } | { ok: false; fieldErrors: FieldErrors }>
  pickDirectory(): Promise<{ ok: boolean; path?: string }>
  startCapture(mode: CaptureMode): Promise<{ ok: boolean }>
  overlayInit(): Promise<OverlayInitData>
  beginEdit(): Promise<{ ok: boolean }>
  cancelOverlay(): Promise<{ ok: boolean }>
  /** `background`: id do fundo do embelezar aplicado à imagem (ausente se sem acabamento). */
  copyImage(dataUrl: string, background?: string): Promise<{ ok: boolean }>
  /** Copia uma cor como texto: `#RRGGBB`, `rgb(...)` ou `hsl(...)` (0014). Não fecha o overlay. */
  copyColor(value: string): Promise<{ ok: boolean; error?: string }>
  saveImage(dataUrl: string, background?: string): Promise<SaveResult>
  saveImageAs(dataUrl: string, background?: string): Promise<SaveResult>
  /** Lê o texto da imagem (OCR do Windows) e o copia como texto para o clipboard. */
  ocrImage(dataUrl: string): Promise<OcrResult>
  /** Fixa a imagem na tela numa janela sempre no topo (0015) e fecha o editor. `bounds` em DIP. */
  pinImage(dataUrl: string, bounds?: Rect): Promise<{ ok: boolean; error?: string }>
  /** Na janela fixada: a imagem que ela mostra. */
  pinInit(): Promise<{ dataUrl: string; opacity: number } | null>
  pinClose(): Promise<void>
  pinCopy(): Promise<{ ok: boolean }>
  /** Amplia (>1) ou reduz (<1) a janela fixada mantendo a proporção. */
  pinZoom(factor: number): Promise<void>
  /** Sem valor (NaN), avança no ciclo 100% → 70% → 40%; devolve a opacidade nova. */
  pinSetOpacity(opacity: number): Promise<number | undefined>
  /** Move a janela fixada (arrasto feito pelo próprio conteúdo). */
  pinMoveBy(dx: number, dy: number): void
  /** Captura com rolagem (0018): `rect` em DIP do desktop; o resultado abre num editor novo. */
  scrollCapture(rect: Rect): Promise<{ ok: boolean; frames?: number; error?: string }>
  getVersion(): Promise<string>
  galleryInit(): Promise<GalleryInitData>
  gallerySaveAll(): Promise<{ ok: boolean; folder?: string; error?: string }>
  /** Sem `uniformSize`, o main usa a preferência salva (`pdfUniformSize`). */
  galleryExportPdf(options?: {
    uniformSize?: boolean
  }): Promise<{ ok: boolean; filePath?: string; error?: string }>
  galleryDragItems(indices: number[]): { ok: boolean }
  galleryEditItem(index: number): Promise<{ ok: boolean }>
  galleryClose(): Promise<void>
  onGalleryRefresh(callback: () => void): () => void
}
