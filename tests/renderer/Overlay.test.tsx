// @vitest-environment jsdom
// Componente do overlay de captura — feature 0007 (seleção atravessando monitores).
// jsdom não implementa canvas 2D nem PointerEvent: ambos são stubados na fronteira
// do browser (nunca módulos internos do projeto).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { axe } from 'jest-axe'
import type { DisplayCapture, OverlayInitData, WindowInfo } from '@shared/types'
import { Overlay } from '../../src/renderer/overlay/Overlay'
import { settingsFactory } from '../factories/settingsFactory'
import { displayCaptureFactory } from '../factories/displayCaptureFactory'
import { displayInfoFactory } from '../factories/displayInfoFactory'

// ---------------------------------------------------------------------------
// Stubs de fronteira do browser
// ---------------------------------------------------------------------------

interface CtxCall {
  canvas: HTMLCanvasElement
  method: string
  args: unknown[]
}

let ctxCalls: CtxCall[] = []
/** Cor RGBA devolvida por getImageData — define o que a lupa "lê" (feature 0008). */
let pixelColor = [0, 0, 0, 255]

function makeCtxStub(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const record =
    (method: string) =>
    (...args: unknown[]): void => {
      ctxCalls.push({ canvas, method, args })
    }
  return {
    canvas,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    imageSmoothingEnabled: true,
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    clearRect: record('clearRect'),
    drawImage: record('drawImage'),
    save: record('save'),
    restore: record('restore'),
    setLineDash: record('setLineDash'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    stroke: record('stroke'),
    fill: record('fill'),
    clip: record('clip'),
    arc: record('arc'),
    arcTo: record('arcTo'),
    ellipse: record('ellipse'),
    quadraticCurveTo: record('quadraticCurveTo'),
    fillText: record('fillText'),
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop: (): void => {} }),
    // Cor devolvida à lupa; `pixelColor` é ajustável por teste.
    getImageData: () => ({ data: Uint8ClampedArray.from(pixelColor) })
  } as unknown as CanvasRenderingContext2D
}

function installCanvasStub(): void {
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    return makeCtxStub(this)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

/** Tamanho natural declarado por dataUrl — `Image` do jsdom não decodifica nada. */
const imageSizes = new Map<string, { width: number; height: number }>()

function installImageStub(): void {
  class FakeImage {
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    naturalWidth = 0
    naturalHeight = 0
    private _src = ''
    set src(value: string) {
      this._src = value
      const size = imageSizes.get(value) ?? { width: 1920, height: 1080 }
      this.naturalWidth = size.width
      this.naturalHeight = size.height
      queueMicrotask(() => this.onload?.())
    }
    get src(): string {
      return this._src
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(globalThis as any).Image = FakeImage
}

/** jsdom não implementa PointerEvent; MouseEvent carrega clientX/clientY igual. */
function installPointerEventStub(): void {
  const w = window as unknown as Record<string, unknown>
  if (!w.PointerEvent) w.PointerEvent = window.MouseEvent
}

function fakePreload(data: OverlayInitData | null) {
  const api = {
    overlayInit: vi.fn().mockResolvedValue(data),
    beginEdit: vi.fn().mockResolvedValue({ ok: true }),
    cancelOverlay: vi.fn().mockResolvedValue({ ok: true }),
    copyImage: vi.fn().mockResolvedValue({ ok: true }),
    copyColor: vi.fn().mockResolvedValue({ ok: true }),
    saveImage: vi.fn().mockResolvedValue({ ok: true }),
    saveImageAs: vi.fn().mockResolvedValue({ ok: true }),
    ocrImage: vi.fn().mockResolvedValue({ ok: true, chars: 42, language: "pt-BR" }),
    pinImage: vi.fn().mockResolvedValue({ ok: true }),
    pinInit: vi.fn().mockResolvedValue(null),
    pinClose: vi.fn(),
    pinCopy: vi.fn().mockResolvedValue({ ok: true }),
    pinZoom: vi.fn(),
    pinSetOpacity: vi.fn(),
    pinMoveBy: vi.fn(),
    scrollCapture: vi.fn().mockResolvedValue({ ok: true, frames: 3 }),
    getSettings: vi.fn(),
    saveSettings: vi.fn().mockResolvedValue({ ok: true, settings: null }),
    pickDirectory: vi.fn(),
    startCapture: vi.fn(),
    getVersion: vi.fn(),
    galleryInit: vi.fn(),
    gallerySaveAll: vi.fn(),
    galleryExportPdf: vi.fn(),
    galleryDragItems: vi.fn(),
    galleryEditItem: vi.fn(),
    galleryClose: vi.fn(),
    onGalleryRefresh: vi.fn().mockReturnValue(() => {})
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  window.arcanshot = api as any
  return api
}

/** Dois monitores 1920×1080 lado a lado: união 3840×1080, escala 1. */
function dualAreaInit(): { data: OverlayInitData; captures: DisplayCapture[] } {
  const [a, b] = displayInfoFactory.sideBySide()
  const captures = [
    displayCaptureFactory.fromDisplay(a, { dataUrl: 'data:image/png;base64,AAA' }),
    displayCaptureFactory.fromDisplay(b, { dataUrl: 'data:image/png;base64,BBB' })
  ]
  imageSizes.set('data:image/png;base64,AAA', { width: 1920, height: 1080 })
  imageSizes.set('data:image/png;base64,BBB', { width: 1920, height: 1080 })
  return { data: { mode: 'area', displays: captures, settings: settingsFactory() }, captures }
}

/**
 * Aguarda o fim do init assíncrono. A largura inline do canvas só é definida depois
 * que o canvas base existe — condição válida em todos os modos (em `redit` o cursor
 * já nasce 'default', então a classe do cursor não serve como sinal).
 */
async function renderOverlay(data: OverlayInitData) {
  const api = fakePreload(data)
  const view = render(<Overlay />)
  await waitFor(() => {
    const canvas = document.querySelector('.overlay-canvas') as HTMLCanvasElement | null
    expect(canvas?.style.width).toBeTruthy()
  })
  return { api, ...view }
}

/** Chamadas de contexto do canvas base (o primeiro a receber um contexto). */
function baseCalls(): CtxCall[] {
  const baseCanvas = ctxCalls[0]?.canvas
  return ctxCalls.filter((c) => c.canvas === baseCanvas)
}

function drag(from: { x: number; y: number }, to: { x: number; y: number }): void {
  const root = screen.getByTestId('editor-overlay')
  fireEvent.pointerDown(root, { clientX: from.x, clientY: from.y })
  fireEvent.pointerMove(root, { clientX: to.x, clientY: to.y })
  fireEvent.pointerUp(root, { clientX: to.x, clientY: to.y })
}

const originalGetContext = HTMLCanvasElement.prototype.getContext
const originalToDataURL = HTMLCanvasElement.prototype.toDataURL

beforeEach(() => {
  ctxCalls = []
  pixelColor = [0, 0, 0, 255]
  imageSizes.clear()
  installCanvasStub()
  installImageStub()
  installPointerEventStub()
  // jsdom não implementa toDataURL: sem stub, a exportação devolveria vazio e as
  // ações de copiar/salvar nunca seriam disparadas.
  HTMLCanvasElement.prototype.toDataURL = function (this: HTMLCanvasElement, type?: string) {
    return `data:${type ?? 'image/png'};w=${this.width};h=${this.height}`
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
})

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext
  HTMLCanvasElement.prototype.toDataURL = originalToDataURL
  vi.restoreAllMocks()
})

// ---------------------------------------------------------------------------

describe('Overlay — composição multi-monitor no modo área', () => {
  it('CT-FC-20: canvas base tem as dimensões da união dos monitores (RN-02, RN-05)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    const fill = baseCalls().find((c) => c.method === 'fillRect')
    expect(fill?.args).toEqual([0, 0, 3840, 1080])
  })

  it('CT-FC-20b: DPI misto usa a maior escala entre os monitores (RN-05)', async () => {
    const [a, b] = displayInfoFactory.mixedDpi() // 2560×1440@1.5 + 1920×1080@1
    const captures = [
      displayCaptureFactory.fromDisplay(a, { dataUrl: 'data:image/png;base64,AAA' }),
      displayCaptureFactory.fromDisplay(b, { dataUrl: 'data:image/png;base64,BBB' })
    ]
    await renderOverlay({ mode: 'area', displays: captures, settings: settingsFactory() })

    // união = 4480×1440 DIP; escala 1.5 → 6720×2160
    const fill = baseCalls().find((c) => c.method === 'fillRect')
    expect(fill?.args).toEqual([0, 0, 6720, 2160])
  })

  it('CT-FC-21: preenche o canvas de preto antes de desenhar os displays (RN-04)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    const calls = baseCalls()
    const fillIndex = calls.findIndex((c) => c.method === 'fillRect')
    const firstDraw = calls.findIndex((c) => c.method === 'drawImage')
    expect(fillIndex).toBeGreaterThanOrEqual(0)
    expect(fillIndex).toBeLessThan(firstDraw)
  })

  it('CT-FC-22: cada captura é desenhada na posição relativa correta (RN-03)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    const draws = baseCalls().filter((c) => c.method === 'drawImage')
    expect(draws).toHaveLength(2)
    expect(draws[0].args.slice(1)).toEqual([0, 0, 1920, 1080])
    expect(draws[1].args.slice(1)).toEqual([1920, 0, 1920, 1080])
  })

  it('CT-FC-29: com uma única captura não há composição (FA-3)', async () => {
    const display = displayInfoFactory({
      bounds: { x: 0, y: 0, width: 2560, height: 1440 },
      scaleFactor: 1
    })
    imageSizes.set('data:image/png;base64,SOLO', { width: 2560, height: 1440 })
    const capture = displayCaptureFactory.fromDisplay(display, {
      dataUrl: 'data:image/png;base64,SOLO'
    })
    await renderOverlay({ mode: 'area', displays: [capture], settings: settingsFactory() })

    const calls = baseCalls()
    const draws = calls.filter((c) => c.method === 'drawImage')
    expect(draws).toHaveLength(1)
    // caminho de captura única: drawImage(img, 0, 0) sem retângulo de destino
    expect(draws[0].args.slice(1)).toEqual([0, 0])
  })
})

describe('Overlay — seleção atravessando monitores', () => {
  it('CT-FC-23: arrasto do monitor 1 ao 2 gera seleção maior que um monitor (RN-01)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    // overlay tem 1024 CSS px para 3840 px de imagem → 1 CSS px = 3.75 px de imagem.
    // x=100 → 375 (monitor 1) ; x=900 → 3375 (monitor 2) ; y=50→250 → 187,5→937,5
    drag({ x: 100, y: 50 }, { x: 900, y: 250 })

    const badge = await screen.findByTestId('editor-size-badge')
    expect(badge.textContent).toBe('3000 × 750')
    // 3000 px de largura ultrapassa a largura de um monitor isolado (1920)
    expect(Number(badge.textContent!.split(' × ')[0])).toBeGreaterThan(1920)
  })

  it('CT-FC-24 / CT-FC-25: soltar entra em edição e mostra a toolbar (RN-01)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)

    drag({ x: 100, y: 50 }, { x: 900, y: 250 })

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()
    expect(api.beginEdit).toHaveBeenCalledTimes(1)
  })

  it('CT-FC-26: arrasto contido em um monitor continua funcionando (RN-06)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    // x de 100 a 300 CSS → 375 a 1125 de imagem: tudo dentro do monitor 1 (largura 1920)
    drag({ x: 100, y: 50 }, { x: 300, y: 250 })

    const badge = await screen.findByTestId('editor-size-badge')
    expect(badge.textContent).toBe('750 × 750')
    expect(await screen.findByRole('toolbar')).toBeInTheDocument()
  })

  it('CT-FC-27: arrasto menor que o mínimo é descartado (FA-5)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)

    drag({ x: 100, y: 100 }, { x: 100.2, y: 100.2 })

    expect(api.beginEdit).not.toHaveBeenCalled()
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('CT-FC-28: Esc durante a seleção cancela o overlay (RN-09)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(api.cancelOverlay).toHaveBeenCalledTimes(1)
  })
})

describe('Overlay — acessibilidade', () => {
  it('CT-FC-30: sem violações sérias/críticas no modo de edição', async () => {
    const { data } = dualAreaInit()
    const { container } = await renderOverlay(data)

    drag({ x: 100, y: 100 }, { x: 900, y: 400 })
    await screen.findByRole('toolbar')

    expect(await axe(container)).toHaveNoViolations()
  })
})

// ---------------------------------------------------------------------------
// Feature 0008 — lupa, conta-gotas, traço livre, tarja e embelezar
// ---------------------------------------------------------------------------

/** Entra em modo de edição fazendo uma seleção válida. */
async function enterEditMode(): Promise<void> {
  drag({ x: 100, y: 50 }, { x: 500, y: 250 })
  await screen.findByRole('toolbar')
}

function pickTool(id: string): void {
  fireEvent.click(screen.getByTestId(`editor-tool-${id}`))
}

function move(x: number, y: number): void {
  fireEvent.pointerMove(screen.getByTestId('editor-overlay'), { clientX: x, clientY: y })
}

describe('Overlay — lupa e conta-gotas', () => {
  it('CT-FC-40: a lupa aparece durante a seleção de área (RN-01)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    expect(screen.queryByTestId('editor-magnifier')).not.toBeInTheDocument()
    move(200, 120)
    expect(await screen.findByTestId('editor-magnifier')).toBeInTheDocument()
  })

  it('CT-FC-41: a lupa some ao entrar em edição (RN-01)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)

    move(200, 120)
    expect(screen.getByTestId('editor-magnifier')).toBeInTheDocument()

    await enterEditMode()
    expect(screen.queryByTestId('editor-magnifier')).not.toBeInTheDocument()
  })

  it('CT-FC-42: a lupa reaparece ao ativar o conta-gotas (RN-01)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('eyedropper')
    move(220, 130)

    expect(await screen.findByTestId('editor-magnifier')).toBeInTheDocument()
  })

  it('CT-FC-43: clicar com o conta-gotas copia o hexadecimal lido (RN-04)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()

    pixelColor = [0x3b, 0x82, 0xf6, 255]
    pickTool('eyedropper')
    move(220, 130)
    await screen.findByTestId('editor-magnifier')

    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), { clientX: 220, clientY: 130 })

    expect(api.copyColor).toHaveBeenCalledWith('#3B82F6')
  })

  it('CT-FC-44: o conta-gotas não cria anotação (RN-05)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('eyedropper')
    move(220, 130)
    await screen.findByTestId('editor-magnifier')

    const root = screen.getByTestId('editor-overlay')
    fireEvent.pointerDown(root, { clientX: 220, clientY: 130 })
    fireEvent.pointerMove(root, { clientX: 300, clientY: 200 })
    fireEvent.pointerUp(root, { clientX: 300, clientY: 200 })

    // nada a desfazer ⇒ nenhuma anotação foi criada
    expect(screen.getByTestId('editor-undo')).toBeDisabled()
  })

  it('CT-FC-45: a cor lida passa a ser a cor ativa das anotações (RN-04)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pixelColor = [0xff, 0x00, 0x00, 255]
    pickTool('eyedropper')
    move(220, 130)
    await screen.findByTestId('editor-magnifier')
    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), { clientX: 220, clientY: 130 })

    const custom = screen.getByTestId('editor-color-custom') as HTMLInputElement
    expect(custom.value).toBe('#ff0000')
  })
})

describe('Overlay — traço livre e tarja sólida', () => {
  it('CT-FC-46: arrastar com traço livre cria uma anotação de vários pontos (RN-07)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('pencil')
    const root = screen.getByTestId('editor-overlay')
    fireEvent.pointerDown(root, { clientX: 150, clientY: 100 })
    fireEvent.pointerMove(root, { clientX: 200, clientY: 130 })
    fireEvent.pointerMove(root, { clientX: 250, clientY: 160 })
    fireEvent.pointerMove(root, { clientX: 300, clientY: 190 })
    fireEvent.pointerUp(root, { clientX: 300, clientY: 190 })

    await waitFor(() => expect(screen.getByTestId('editor-undo')).not.toBeDisabled())
    // traço suavizado ⇒ curvas quadráticas no render
    await waitFor(() => expect(ctxCalls.some((c) => c.method === 'quadraticCurveTo')).toBe(true))
  })

  it('CT-FC-47: clique sem arrasto com traço livre não cria anotação (RN-09, FA-6)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('pencil')
    const root = screen.getByTestId('editor-overlay')
    fireEvent.pointerDown(root, { clientX: 150, clientY: 100 })
    fireEvent.pointerUp(root, { clientX: 150, clientY: 100 })

    expect(screen.getByTestId('editor-undo')).toBeDisabled()
  })

  it('CT-FC-48: arrastar com tarja cria anotação opaca (RN-11)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('redact')
    drag({ x: 150, y: 100 }, { x: 300, y: 200 })

    await waitFor(() => expect(screen.getByTestId('editor-undo')).not.toBeDisabled())
  })

  it('CT-FC-49: tarja menor que o mínimo é descartada (RN-13)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('redact')
    drag({ x: 150, y: 100 }, { x: 150.1, y: 100.1 })

    expect(screen.getByTestId('editor-undo')).toBeDisabled()
  })

  it('CT-FC-50: tarja é desfeita por Ctrl+Z (RN-10, RN-14)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('redact')
    drag({ x: 150, y: 100 }, { x: 300, y: 200 })
    await waitFor(() => expect(screen.getByTestId('editor-undo')).not.toBeDisabled())

    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })

    await waitFor(() => expect(screen.getByTestId('editor-undo')).toBeDisabled())
    expect(screen.getByTestId('editor-redo')).not.toBeDisabled()
  })

  it('CT-FC-56: sem regressão — as ferramentas antigas seguem criando anotações', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    pickTool('rect')
    drag({ x: 150, y: 100 }, { x: 300, y: 200 })

    await waitFor(() => expect(screen.getByTestId('editor-undo')).not.toBeDisabled())
  })
})

describe('Overlay — embelezar', () => {
  it('CT-FC-51: o botão abre e fecha o painel (RN-15)', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()

    expect(screen.queryByTestId('editor-beautify-panel')).not.toBeInTheDocument()

    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    expect(await screen.findByTestId('editor-beautify-panel')).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    await waitFor(() =>
      expect(screen.queryByTestId('editor-beautify-panel')).not.toBeInTheDocument()
    )
  })

  it('CT-FC-52: ajuste no painel é persistido via saveSettings (RN-19)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()

    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    await screen.findByTestId('editor-beautify-panel')

    fireEvent.click(screen.getByTestId('editor-beautify-bg-ocean'))

    // debounce: a gravação só acontece depois da pausa
    await waitFor(
      () =>
        expect(api.saveSettings).toHaveBeenCalledWith(
          expect.objectContaining({ beautifyBackground: 'ocean' })
        ),
      { timeout: 2000 }
    )
  })

  it('CT-FC-53: falha ao persistir não quebra a tela (RN-20, FA-5)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    api.saveSettings.mockRejectedValue(new Error('disco cheio'))
    await enterEditMode()

    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    await screen.findByTestId('editor-beautify-panel')
    fireEvent.click(screen.getByTestId('editor-beautify-bg-forest'))

    await waitFor(() => expect(api.saveSettings).toHaveBeenCalled(), { timeout: 2000 })

    // o painel continua de pé e o ajuste vale para a captura atual
    expect(screen.getByTestId('editor-beautify-panel')).toBeInTheDocument()
    expect(screen.getByTestId('editor-beautify-bg-forest')).toHaveAttribute('aria-pressed', 'true')
  })

  it('CT-FC-54: copiar com acabamento ligado envia a imagem embelezada (RN-15)', async () => {
    const [a, b] = displayInfoFactory.sideBySide()
    const captures = [
      displayCaptureFactory.fromDisplay(a, { dataUrl: 'data:image/png;base64,AAA' }),
      displayCaptureFactory.fromDisplay(b, { dataUrl: 'data:image/png;base64,BBB' })
    ]
    imageSizes.set('data:image/png;base64,AAA', { width: 1920, height: 1080 })
    imageSizes.set('data:image/png;base64,BBB', { width: 1920, height: 1080 })

    const { api } = await renderOverlay({
      mode: 'area',
      displays: captures,
      settings: settingsFactory.beautified()
    })
    await enterEditMode()

    ctxCalls = []
    fireEvent.click(screen.getByTestId('editor-copy'))

    expect(api.copyImage).toHaveBeenCalledTimes(1)
    // o acabamento recorta a imagem pelos cantos arredondados antes de exportar
    expect(ctxCalls.some((c) => c.method === 'clip')).toBe(true)
  })

  it('CT-FC-56: copiar/salvar com acabamento ligado informa o fundo para o PDF da galeria (0010)', async () => {
    const [a, b] = displayInfoFactory.sideBySide()
    const captures = [
      displayCaptureFactory.fromDisplay(a, { dataUrl: 'data:image/png;base64,AAA' }),
      displayCaptureFactory.fromDisplay(b, { dataUrl: 'data:image/png;base64,BBB' })
    ]
    imageSizes.set('data:image/png;base64,AAA', { width: 1920, height: 1080 })
    imageSizes.set('data:image/png;base64,BBB', { width: 1920, height: 1080 })

    const { api } = await renderOverlay({
      mode: 'area',
      displays: captures,
      settings: settingsFactory.beautified({ beautifyBackground: 'violet' })
    })
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-copy'))
    fireEvent.click(screen.getByTestId('editor-save'))
    fireEvent.click(screen.getByTestId('editor-save-as'))

    expect(api.copyImage).toHaveBeenCalledWith(expect.any(String), 'violet')
    expect(api.saveImage).toHaveBeenCalledWith(expect.any(String), 'violet')
    expect(api.saveImageAs).toHaveBeenCalledWith(expect.any(String), 'violet')
  })

  it('CT-FC-57: sem acabamento ou com fundo transparente, nenhum fundo é informado (0010)', async () => {
    const [a, b] = displayInfoFactory.sideBySide()
    const captures = [
      displayCaptureFactory.fromDisplay(a, { dataUrl: 'data:image/png;base64,AAA' }),
      displayCaptureFactory.fromDisplay(b, { dataUrl: 'data:image/png;base64,BBB' })
    ]
    imageSizes.set('data:image/png;base64,AAA', { width: 1920, height: 1080 })
    imageSizes.set('data:image/png;base64,BBB', { width: 1920, height: 1080 })

    for (const settings of [
      settingsFactory({ beautifyEnabled: false, beautifyBackground: 'violet' }),
      settingsFactory.beautified({ beautifyBackground: 'none' })
    ]) {
      const { api, unmount } = await renderOverlay({ mode: 'area', displays: captures, settings })
      await enterEditMode()
      fireEvent.click(screen.getByTestId('editor-copy'))
      expect(api.copyImage).toHaveBeenCalledWith(expect.any(String), undefined)
      unmount()
    }
  })

  it('CT-FC-58: em re-edição nenhum fundo é informado (o acabamento não é reaplicado) (0010)', async () => {
    imageSizes.set('data:image/png;base64,RED', { width: 800, height: 600 })
    const { api } = await renderOverlay({
      mode: 'redit',
      displays: [displayCaptureFactory({ dataUrl: 'data:image/png;base64,RED' })],
      settings: settingsFactory.beautified({ beautifyBackground: 'violet' })
    })
    await screen.findByRole('toolbar')
    fireEvent.click(screen.getByTestId('editor-copy'))
    expect(api.copyImage).toHaveBeenCalledWith(expect.any(String), undefined)
  })

  it('CT-FC-55: em modo redit o botão de embelezar não aparece (RN-21)', async () => {
    imageSizes.set('data:image/png;base64,RED', { width: 800, height: 600 })
    const capture = displayCaptureFactory({ dataUrl: 'data:image/png;base64,RED' })

    await renderOverlay({
      mode: 'redit',
      displays: [capture],
      settings: settingsFactory.beautified()
    })
    await screen.findByRole('toolbar')

    expect(screen.queryByTestId('editor-beautify-toggle')).not.toBeInTheDocument()
  })

  it('em modo redit o acabamento não é aplicado na exportação (RN-21)', async () => {
    imageSizes.set('data:image/png;base64,RED', { width: 800, height: 600 })
    const capture = displayCaptureFactory({ dataUrl: 'data:image/png;base64,RED' })

    const { api } = await renderOverlay({
      mode: 'redit',
      displays: [capture],
      settings: settingsFactory.beautified()
    })
    await screen.findByRole('toolbar')

    ctxCalls = []
    fireEvent.click(screen.getByTestId('editor-copy'))

    expect(api.copyImage).toHaveBeenCalledTimes(1)
    // sem acabamento ⇒ sem recorte de cantos arredondados
    expect(ctxCalls.some((c) => c.method === 'clip')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// 0011 — captura de janela por Ctrl+clique
// ---------------------------------------------------------------------------

describe('Overlay — captura de janela por Ctrl+clique (0011)', () => {
  /** Dois monitores 1920×1080 lado a lado (união 3840×1080, escala 1) + janelas em DIP. */
  function windowsInit(windows = defaultWindows()): OverlayInitData {
    return { ...dualAreaInit().data, windows }
  }
  function defaultWindows(): WindowInfo[] {
    return [
      { x: 1000, y: 100, width: 800, height: 600, title: 'Planilha — Excel' },
      { x: 0, y: 0, width: 3000, height: 1000, title: 'Área grande' }
    ]
  }
  // overlay de 1024 CSS px para 3840 px de imagem: 1 CSS px = 3,75 px de imagem
  const IN_SHEET = { x: 400, y: 100 } // imagem (1500, 375): dentro das duas janelas
  const ONLY_BIG = { x: 100, y: 100 } // imagem (375, 375): só na janela grande
  const OUTSIDE = { x: 933, y: 240 } // imagem (3500, 900): fora de todas

  function ctrlDown(): void {
    fireEvent.keyDown(window, { key: 'Control', ctrlKey: true })
  }
  function hover(p: { x: number; y: number }, ctrlKey = true): void {
    fireEvent.pointerMove(screen.getByTestId('editor-overlay'), {
      clientX: p.x,
      clientY: p.y,
      ctrlKey
    })
  }

  it('CT-FC-60: com janelas disponíveis, a dica de Ctrl+clique aparece na seleção', async () => {
    await renderOverlay(windowsInit())
    expect(screen.getByTestId('editor-window-hint')).toHaveTextContent(/Ctrl/)
  })

  it('CT-FC-60b: sem lista de janelas não há dica nem destaque', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    expect(screen.queryByTestId('editor-window-hint')).not.toBeInTheDocument()

    ctrlDown()
    hover(IN_SHEET)
    expect(screen.queryByTestId('editor-window-label')).not.toBeInTheDocument()
  })

  it('CT-FC-61: Ctrl+clique numa janela seleciona o retângulo dela e abre a edição', async () => {
    const { api } = await renderOverlay(windowsInit())

    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), {
      clientX: IN_SHEET.x,
      clientY: IN_SHEET.y,
      ctrlKey: true
    })

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()
    expect(api.beginEdit).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('editor-size-badge').textContent).toBe('800 × 600')
  })

  it('CT-FC-61b: vale a janela de cima quando duas se sobrepõem', async () => {
    await renderOverlay(windowsInit())
    ctrlDown()
    hover(IN_SHEET)
    expect(screen.getByTestId('editor-window-label')).toHaveTextContent('Planilha — Excel')

    hover(ONLY_BIG)
    expect(screen.getByTestId('editor-window-label')).toHaveTextContent('Área grande')
  })

  it('CT-FC-62: com Ctrl, a janela sob o mouse mostra título e medida e a lupa sai de cena', async () => {
    await renderOverlay(windowsInit())
    expect(screen.queryByTestId('editor-window-label')).not.toBeInTheDocument()

    ctrlDown()
    hover(IN_SHEET)

    const label = await screen.findByTestId('editor-window-label')
    expect(label).toHaveTextContent('Planilha — Excel')
    expect(label).toHaveTextContent('800 × 600')
    expect(screen.queryByTestId('editor-magnifier')).not.toBeInTheDocument()
    expect(screen.queryByTestId('editor-window-hint')).not.toBeInTheDocument()
  })

  it('CT-FC-62b: o contorno da janela é desenhado no canvas e some ao soltar o Ctrl', async () => {
    await renderOverlay(windowsInit())
    ctrlDown()
    hover(IN_SHEET)

    await waitFor(() => {
      const rects = ctxCalls.filter((c) => c.method === 'strokeRect')
      expect(rects.at(-1)?.args).toEqual([1000, 100, 800, 600])
    })

    fireEvent.keyUp(window, { key: 'Control', ctrlKey: false })
    await waitFor(() =>
      expect(screen.queryByTestId('editor-window-label')).not.toBeInTheDocument()
    )
  })

  it('CT-FC-62c: sem Ctrl nada é destacado, mesmo sobre uma janela', async () => {
    await renderOverlay(windowsInit())
    hover(IN_SHEET, false)
    expect(screen.queryByTestId('editor-window-label')).not.toBeInTheDocument()
  })

  it('CT-FC-63: sem Ctrl, o arrasto de área continua igual (a janela é ignorada)', async () => {
    const { api } = await renderOverlay(windowsInit())

    drag({ x: 100, y: 50 }, { x: 300, y: 250 })

    expect((await screen.findByTestId('editor-size-badge')).textContent).toBe('750 × 750')
    expect(api.beginEdit).toHaveBeenCalledTimes(1)
  })

  it('CT-FC-64: Ctrl+clique fora de qualquer janela cai no arrasto normal', async () => {
    const { api } = await renderOverlay(windowsInit())
    const root = screen.getByTestId('editor-overlay')

    // clique sem arrasto: nada é selecionado
    fireEvent.pointerDown(root, { clientX: OUTSIDE.x, clientY: OUTSIDE.y, ctrlKey: true })
    fireEvent.pointerUp(root, { clientX: OUTSIDE.x, clientY: OUTSIDE.y, ctrlKey: true })
    expect(api.beginEdit).not.toHaveBeenCalled()

    // com arrasto, seleciona a área desenhada
    fireEvent.pointerDown(root, { clientX: 700, clientY: 100, ctrlKey: true })
    fireEvent.pointerMove(root, { clientX: 900, clientY: 250, ctrlKey: true })
    fireEvent.pointerUp(root, { clientX: 900, clientY: 250, ctrlKey: true })
    expect(await screen.findByRole('toolbar')).toBeInTheDocument()
    expect(api.beginEdit).toHaveBeenCalledTimes(1)
  })

  it('CT-FC-65: a janela que passa da borda da imagem é recortada ao que está visível', async () => {
    await renderOverlay(
      windowsInit([{ x: 3700, y: 900, width: 400, height: 300, title: 'Meio fora' }])
    )

    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), {
      clientX: 1000,
      clientY: 253,
      ctrlKey: true
    })

    expect((await screen.findByTestId('editor-size-badge')).textContent).toBe('140 × 180')
  })

  it('CT-FC-66: sem violações de acessibilidade com a dica e o destaque (axe)', async () => {
    const { container } = await renderOverlay(windowsInit())
    ctrlDown()
    hover(IN_SHEET)
    await screen.findByTestId('editor-window-label')
    expect(await axe(container)).toHaveNoViolations()
  })
})

// ---------------------------------------------------------------------------
// 0012 — OCR do print (copiar o texto da imagem)
// ---------------------------------------------------------------------------

describe('Overlay — OCR do print (0012)', () => {
  async function editing(
    ocrImage?: ReturnType<typeof vi.fn>
  ): Promise<{ api: ReturnType<typeof fakePreload> }> {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    if (ocrImage) api.ocrImage = ocrImage as typeof api.ocrImage
    await enterEditMode()
    return { api }
  }

  it('CT-FC-70: o botão lê o texto da seleção, copia e mantém o editor aberto', async () => {
    const { api } = await editing()

    fireEvent.click(screen.getByTestId('editor-ocr'))

    const status = await screen.findByTestId('editor-ocr-status')
    await waitFor(() => expect(status).toHaveTextContent('Texto copiado · 42 caracteres'))
    expect(api.ocrImage).toHaveBeenCalledTimes(1)
    expect(api.ocrImage.mock.calls[0][0]).toMatch(/^data:image\/png/)
    // o editor segue de pé: nada foi fechado, copiado como imagem nem salvo
    expect(api.cancelOverlay).not.toHaveBeenCalled()
    expect(api.copyImage).not.toHaveBeenCalled()
    expect(api.saveImage).not.toHaveBeenCalled()
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
  })

  it('CT-FC-70b: o OCR lê a imagem sem o acabamento do embelezar', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay({ ...data, settings: settingsFactory.beautified() })
    await enterEditMode()
    ctxCalls = []

    fireEvent.click(screen.getByTestId('editor-ocr'))
    await waitFor(() => expect(api.ocrImage).toHaveBeenCalled())

    // sem recorte de cantos arredondados (que só o acabamento faz)
    expect(ctxCalls.some((c) => c.method === 'clip')).toBe(false)
  })

  it('CT-FC-71: Ctrl+Shift+C aciona o OCR; Ctrl+C continua copiando a imagem', async () => {
    const { api } = await editing()

    fireEvent.keyDown(window, { key: 'C', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(api.ocrImage).toHaveBeenCalledTimes(1))
    expect(api.copyImage).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'c', ctrlKey: true })
    await waitFor(() => expect(api.copyImage).toHaveBeenCalledTimes(1))
    expect(api.ocrImage).toHaveBeenCalledTimes(1)
  })

  it('CT-FC-72: durante a leitura mostra o aviso, desabilita o botão e ignora novo pedido', async () => {
    let finish: (v: unknown) => void = () => {}
    const pending = vi.fn().mockReturnValue(new Promise((r) => (finish = r)))
    await editing(pending)

    fireEvent.click(screen.getByTestId('editor-ocr'))
    expect(await screen.findByTestId('editor-ocr-status')).toHaveTextContent('Lendo o texto')
    expect(screen.getByTestId('editor-ocr')).toBeDisabled()

    fireEvent.keyDown(window, { key: 'C', ctrlKey: true, shiftKey: true })
    expect(pending).toHaveBeenCalledTimes(1)

    finish({ ok: true, chars: 1, language: 'pt-BR' })
    await waitFor(() =>
      expect(screen.getByTestId('editor-ocr-status')).toHaveTextContent('1 caractere')
    )
    expect(screen.getByTestId('editor-ocr')).toBeEnabled()
  })

  it('CT-FC-73: sem texto na área, avisa e não copia nada', async () => {
    await editing(vi.fn().mockResolvedValue({ ok: false, reason: 'empty' }))
    fireEvent.click(screen.getByTestId('editor-ocr'))
    await waitFor(() =>
      expect(screen.getByTestId('editor-ocr-status')).toHaveTextContent(
        'Nenhum texto encontrado nessa área'
      )
    )
  })

  it('CT-FC-74: OCR indisponível no Windows explica o que falta', async () => {
    await editing(vi.fn().mockResolvedValue({ ok: false, reason: 'unavailable' }))
    fireEvent.click(screen.getByTestId('editor-ocr'))
    await waitFor(() =>
      expect(screen.getByTestId('editor-ocr-status')).toHaveTextContent(/OCR indisponível/)
    )
  })

  it('CT-FC-75: erro do main ou da ponte avisa e o editor continua utilizável', async () => {
    await editing(vi.fn().mockResolvedValue({ ok: false, reason: 'error', error: 'falhou' }))
    fireEvent.click(screen.getByTestId('editor-ocr'))
    await waitFor(() =>
      expect(screen.getByTestId('editor-ocr-status')).toHaveTextContent(/Não foi possível ler/)
    )
    expect(screen.getByTestId('editor-ocr')).toBeEnabled()
  })

  it('CT-FC-75b: a ponte lançando exceção também vira aviso de erro', async () => {
    await editing(vi.fn().mockRejectedValue(new Error('ipc caiu')))
    fireEvent.click(screen.getByTestId('editor-ocr'))
    await waitFor(() =>
      expect(screen.getByTestId('editor-ocr-status')).toHaveTextContent(/Não foi possível ler/)
    )
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
  })

  it('CT-FC-76: o aviso some sozinho depois de alguns segundos', async () => {
    await editing()
    fireEvent.click(screen.getByTestId('editor-ocr'))
    await screen.findByTestId('editor-ocr-status')

    await waitFor(
      () => expect(screen.queryByTestId('editor-ocr-status')).not.toBeInTheDocument(),
      { timeout: 6000 }
    )
  }, 10_000)

  it('CT-FC-77: sem violações de acessibilidade com o botão e o aviso (axe)', async () => {
    const { container } = await renderOverlay(dualAreaInit().data).then(async (r) => {
      await enterEditMode()
      fireEvent.click(screen.getByTestId('editor-ocr'))
      await screen.findByTestId('editor-ocr-status')
      return r
    })
    expect(await axe(container)).toHaveNoViolations()
  })
})

// ---------------------------------------------------------------------------
// v0.8 — janela ativa (0013), cores (0014), fixar (0015), presets (0016),
// ferramentas (0017) e rolagem (0018)
// ---------------------------------------------------------------------------

describe('Overlay — janela ativa pré-selecionada (0013)', () => {
  it('CT-FC-80: com preselect, abre direto na edição com a janela selecionada', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay({ ...data, preselect: { x: 1000, y: 100, width: 800, height: 600 } })

    expect(await screen.findByRole('toolbar')).toBeInTheDocument()
    expect(screen.getByTestId('editor-size-badge').textContent).toBe('800 × 600')
    expect(api.beginEdit).toHaveBeenCalledTimes(1)
  })

  it('CT-FC-81: janela que passa da borda é recortada à imagem', async () => {
    const { data } = dualAreaInit()
    await renderOverlay({ ...data, preselect: { x: 3600, y: 900, width: 600, height: 400 } })
    expect((await screen.findByTestId('editor-size-badge')).textContent).toBe('240 × 180')
  })

  it('CT-FC-82: sem preselect, a seleção de área abre como sempre', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    expect(api.beginEdit).not.toHaveBeenCalled()
  })
})

describe('Overlay — painel de cores (0014)', () => {
  // a lupa só relê a cor quando o cursor muda de lugar: cada leitura num ponto diferente
  let nextX = 220
  async function pick(rgba: number[]): Promise<void> {
    pixelColor = rgba
    nextX += 7
    move(nextX, 130)
    await screen.findByTestId('editor-magnifier')
    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), { clientX: nextX, clientY: 130 })
  }

  it('CT-FC-83: a cor lida aparece no painel com HEX, RGB e HSL para copiar', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()
    pickTool('eyedropper')
    expect(screen.queryByTestId('editor-color-panel')).not.toBeInTheDocument()

    await pick([0x25, 0x63, 0xeb, 255])
    expect(await screen.findByTestId('editor-color-panel')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('editor-color-copy-0-rgb'))
    expect(api.copyColor).toHaveBeenLastCalledWith('rgb(37, 99, 235)')
    fireEvent.click(screen.getByTestId('editor-color-copy-0-hsl'))
    expect(api.copyColor).toHaveBeenLastCalledWith('hsl(221, 83%, 53%)')
    expect(screen.getByTestId('editor-color-copy-0-hsl')).toHaveTextContent('Copiado')
  })

  it('CT-FC-84: com duas cores mostra o contraste WCAG; Limpar esvazia', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('eyedropper')
    await pick([0x76, 0x76, 0x76, 255])
    await pick([0xff, 0xff, 0xff, 255])

    const contrast = await screen.findByTestId('editor-color-contrast')
    expect(contrast).toHaveTextContent('Contraste 4,54:1')
    expect(contrast).toHaveTextContent('✓ AA texto normal')
    expect(contrast).toHaveTextContent('✕ AAA texto normal')

    fireEvent.click(screen.getByTestId('editor-color-clear'))
    expect(screen.queryByTestId('editor-color-panel')).not.toBeInTheDocument()
  })

  it('CT-FC-85: o painel só aparece com o conta-gotas ativo', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('eyedropper')
    await pick([0, 0, 0, 255])
    await screen.findByTestId('editor-color-panel')
    pickTool('rect')
    expect(screen.queryByTestId('editor-color-panel')).not.toBeInTheDocument()
  })
})

describe('Overlay — fixar na tela (0015)', () => {
  it('CT-FC-86: fixar manda a imagem e onde a seleção estava, em DIP', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode() // CSS 100,50 → 500,250 = imagem 375,187.5 → 1875,937.5

    fireEvent.click(screen.getByTestId('editor-pin'))
    await waitFor(() => expect(api.pinImage).toHaveBeenCalledTimes(1))
    const [dataUrl, bounds] = api.pinImage.mock.calls[0]
    expect(dataUrl).toMatch(/^data:image\/png/)
    expect(bounds).toEqual({ x: 375, y: 187.5, width: 1500, height: 750 })
  })

  it('CT-FC-87: falha ao fixar avisa e o editor continua', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    api.pinImage.mockResolvedValue({ ok: false, error: 'sem janela' })
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-pin'))
    expect(await screen.findByTestId('editor-notice')).toHaveTextContent('Não foi possível fixar: sem janela')
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
  })
})

describe('Overlay — captura com rolagem (0018)', () => {
  it('CT-FC-88: o botão manda a região selecionada em DIP para o main', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-scroll'))
    await waitFor(() => expect(api.scrollCapture).toHaveBeenCalledTimes(1))
    expect(api.scrollCapture.mock.calls[0][0]).toEqual({ x: 375, y: 187.5, width: 1500, height: 750 })
  })

  it('CT-FC-89: enquanto rola o botão fica desabilitado; erro vira aviso', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    let finish: (v: unknown) => void = () => {}
    api.scrollCapture.mockReturnValue(new Promise((r) => (finish = r)))
    await enterEditMode()

    fireEvent.click(screen.getByTestId('editor-scroll'))
    await waitFor(() => expect(screen.getByTestId('editor-scroll')).toBeDisabled())
    finish({ ok: false, error: 'Rolagem automática indisponível neste computador' })
    expect(await screen.findByTestId('editor-notice')).toHaveTextContent(
      'Rolagem: Rolagem automática indisponível neste computador'
    )
    expect(screen.getByTestId('editor-scroll')).toBeEnabled()
  })

  it('CT-FC-90: na re-edição não há rolagem (a tela real não está atrás), mas há fixar', async () => {
    imageSizes.set('data:image/png;base64,RED', { width: 800, height: 600 })
    await renderOverlay({
      mode: 'redit',
      displays: [displayCaptureFactory({ dataUrl: 'data:image/png;base64,RED' })],
      settings: settingsFactory()
    })
    await screen.findByRole('toolbar')
    expect(screen.queryByTestId('editor-scroll')).not.toBeInTheDocument()
    expect(screen.getByTestId('editor-pin')).toBeInTheDocument()
  })

  it('CT-FC-91: o resultado da rolagem abre ajustado à janela, sem botão de rolar e com embelezar', async () => {
    imageSizes.set('data:image/png;base64,LONGA', { width: 1000, height: 6000 })
    await renderOverlay({
      mode: 'scroll',
      displays: [displayCaptureFactory({ dataUrl: 'data:image/png;base64,LONGA' })],
      settings: settingsFactory()
    })
    await screen.findByRole('toolbar')
    expect(screen.getByTestId('editor-size-badge').textContent).toBe('1000 × 6000')
    expect(screen.queryByTestId('editor-scroll')).not.toBeInTheDocument()
    expect(screen.getByTestId('editor-beautify-toggle')).toBeInTheDocument()
  })
})

describe('Overlay — ferramentas novas (0017)', () => {
  function dragTool(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const root = screen.getByTestId('editor-overlay')
    fireEvent.pointerDown(root, { clientX: from.x, clientY: from.y })
    fireEvent.pointerMove(root, { clientX: to.x, clientY: to.y })
    fireEvent.pointerUp(root, { clientX: to.x, clientY: to.y })
  }

  it('CT-FC-92: régua cria uma anotação que escreve a medida', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('ruler')
    ctxCalls = []
    dragTool({ x: 150, y: 100 }, { x: 250, y: 100 }) // 100 CSS = 375 px de imagem
    expect(screen.getByTestId('editor-undo')).toBeEnabled()
    await waitFor(() =>
      expect(ctxCalls.some((c) => c.method === 'fillText' && c.args[0] === '375 px')).toBe(true)
    )
  })

  it('CT-FC-93: seta curva cria uma anotação com curva', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('curve')
    ctxCalls = []
    dragTool({ x: 150, y: 100 }, { x: 300, y: 200 })
    expect(screen.getByTestId('editor-undo')).toBeEnabled()
    await waitFor(() => expect(ctxCalls.some((c) => c.method === 'quadraticCurveTo')).toBe(true))
  })

  it('CT-FC-94: lupa amplia a região arrastada; arrasto minúsculo é descartado', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('magnify')

    dragTool({ x: 200, y: 100 }, { x: 201, y: 101 })
    expect(screen.getByTestId('editor-undo')).toBeDisabled()

    ctxCalls = []
    dragTool({ x: 200, y: 100 }, { x: 240, y: 120 })
    expect(screen.getByTestId('editor-undo')).toBeEnabled()
    await waitFor(() => {
      const zoomed = ctxCalls.find((c) => c.method === 'drawImage' && c.args.length === 9)
      expect(zoomed).toBeDefined()
      // região de 150×75 px ampliada 2×
      expect(zoomed!.args.slice(7)).toEqual([300, 150])
    })
  })

  it('CT-FC-95: balão: arrastar e escrever cria o balão com o texto', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('callout')
    dragTool({ x: 200, y: 200 }, { x: 260, y: 120 })

    const input = await screen.findByTestId('editor-text-input')
    fireEvent.change(input, { target: { value: 'Clique aqui' } })
    ctxCalls = []
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.queryByTestId('editor-text-input')).not.toBeInTheDocument()
    expect(screen.getByTestId('editor-undo')).toBeEnabled()
    await waitFor(() =>
      expect(ctxCalls.some((c) => c.method === 'fillText' && c.args[0] === 'Clique aqui')).toBe(true)
    )
  })

  it('CT-FC-96: balão com clique sem arrasto também abre o campo; Esc cancela sem anotar', async () => {
    const { data } = dualAreaInit()
    await renderOverlay(data)
    await enterEditMode()
    pickTool('callout')
    dragTool({ x: 200, y: 200 }, { x: 200, y: 200 })
    const input = await screen.findByTestId('editor-text-input')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByTestId('editor-text-input')).not.toBeInTheDocument()
    expect(screen.getByTestId('editor-undo')).toBeDisabled()
  })
})

describe('Overlay — presets e tamanho final do embelezar (0016)', () => {
  it('CT-FC-97: salvar, aplicar e remover preset persistem nas settings', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    await screen.findByTestId('editor-beautify-panel')

    fireEvent.change(screen.getByTestId('editor-beautify-preset-name'), { target: { value: 'LinkedIn' } })
    fireEvent.click(screen.getByTestId('editor-beautify-preset-save'))
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith({
        beautifyPresets: [expect.objectContaining({ name: 'LinkedIn' })]
      })
    )
    expect(screen.getByTestId('editor-beautify-preset-LinkedIn')).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByTestId('editor-beautify-preset-remove-LinkedIn'))
    await waitFor(() => expect(api.saveSettings).toHaveBeenLastCalledWith({ beautifyPresets: [] }))
    expect(screen.queryByTestId('editor-beautify-preset-LinkedIn')).not.toBeInTheDocument()
  })

  it('CT-FC-98: presets salvos chegam no init; aplicar um troca o acabamento', async () => {
    const { data } = dualAreaInit()
    const preset = {
      name: 'Story',
      background: 'ocean',
      padding: 4,
      rounded: false,
      shadow: false,
      outputSize: 'story'
    }
    await renderOverlay({ ...data, settings: settingsFactory({ beautifyPresets: [preset] }) })
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    fireEvent.click(await screen.findByTestId('editor-beautify-preset-Story'))

    expect(screen.getByTestId('editor-beautify-bg-ocean')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('editor-beautify-size-story')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('editor-beautify-enabled')).toBeChecked()
  })

  it('CT-FC-99: escolher um tamanho final é persistido', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    fireEvent.click(await screen.findByTestId('editor-beautify-size-og'))
    await waitFor(
      () => expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ beautifyOutputSize: 'og' })),
      { timeout: 2000 }
    )
  })

  it('CT-FC-100: digitar o nome do preset não fecha o editor (Esc e atalhos ficam no campo)', async () => {
    const { data } = dualAreaInit()
    const { api } = await renderOverlay(data)
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    const field = await screen.findByTestId('editor-beautify-preset-name')
    fireEvent.keyDown(field, { key: 'Escape' })
    fireEvent.keyDown(field, { key: 'c', ctrlKey: true })
    expect(api.cancelOverlay).not.toHaveBeenCalled()
    expect(api.copyImage).not.toHaveBeenCalled()
  })

  it('CT-FC-101: sem violações de acessibilidade com os painéis novos abertos (axe)', async () => {
    const { data } = dualAreaInit()
    const { container } = await renderOverlay(data)
    await enterEditMode()
    fireEvent.click(screen.getByTestId('editor-beautify-toggle'))
    await screen.findByTestId('editor-beautify-panel')
    pickTool('eyedropper')
    pixelColor = [0x25, 0x63, 0xeb, 255]
    move(220, 130)
    await screen.findByTestId('editor-magnifier')
    fireEvent.pointerDown(screen.getByTestId('editor-overlay'), { clientX: 220, clientY: 130 })
    await screen.findByTestId('editor-color-panel')
    expect(await axe(container)).toHaveNoViolations()
  })
})
