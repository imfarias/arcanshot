import type { BeautifyOptions } from '@shared/beautify'
import { pickExportFormat } from '@shared/beautify'
import { applyBeautify } from './beautify'
import type { Annotation, Point, Rect } from '@shared/types'
import { calloutShape, curveControl, rulerLabel } from '@shared/annotationGeometry'
import { parseHex, relativeLuminance } from '@shared/color'

export interface EditorState {
  annotations: Annotation[]
  undoStack: Annotation[][]
  redoStack: Annotation[][]
}

export function createEditorState(): EditorState {
  return { annotations: [], undoStack: [], redoStack: [] }
}

export function addAnnotation(state: EditorState, annotation: Annotation): EditorState {
  return {
    annotations: [...state.annotations, annotation],
    undoStack: [...state.undoStack, state.annotations],
    redoStack: []
  }
}

export function undo(state: EditorState): EditorState {
  if (state.undoStack.length === 0) return state
  const previous = state.undoStack[state.undoStack.length - 1]
  return {
    annotations: previous,
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, state.annotations]
  }
}

export function redo(state: EditorState): EditorState {
  if (state.redoStack.length === 0) return state
  const next = state.redoStack[state.redoStack.length - 1]
  return {
    annotations: next,
    undoStack: [...state.undoStack, state.annotations],
    redoStack: state.redoStack.slice(0, -1)
  }
}

export function canUndo(state: EditorState): boolean {
  return state.undoStack.length > 0
}

export function canRedo(state: EditorState): boolean {
  return state.redoStack.length > 0
}

/** RN5: sequencial considerando apenas os steps ativos (undo retrocede o contador). */
export function nextStepNumber(state: EditorState): number {
  return state.annotations.filter((a) => a.kind === 'step').length + 1
}

const STEP_RADIUS_FACTOR = 12

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  size: number
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  ctx.beginPath()
  ctx.moveTo(to.x, to.y)
  ctx.lineTo(to.x - size * Math.cos(angle - Math.PI / 6), to.y - size * Math.sin(angle - Math.PI / 6))
  ctx.moveTo(to.x, to.y)
  ctx.lineTo(to.x - size * Math.cos(angle + Math.PI / 6), to.y - size * Math.sin(angle + Math.PI / 6))
  ctx.stroke()
}

/**
 * RN-08: traço à mão livre suavizado. Ligar os pontos com retas produz cantos
 * angulosos quando o mouse se move rápido; usar cada ponto como controle de uma
 * curva quadrática até o ponto médio seguinte devolve uma linha contínua.
 */
export function drawFreehand(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  strokeWidth: number
): void {
  if (points.length === 0) return
  ctx.strokeStyle = color
  ctx.lineWidth = strokeWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()

  if (points.length === 1) {
    // Ponto isolado: um segmento de comprimento zero com lineCap redondo vira um ponto.
    ctx.moveTo(points[0].x, points[0].y)
    ctx.lineTo(points[0].x, points[0].y)
    ctx.stroke()
    return
  }

  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 }
    ctx.quadraticCurveTo(points[i].x, points[i].y, mid.x, mid.y)
  }
  const last = points[points.length - 1]
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
}

/** RN6: pixelização com bloco proporcional, mínimo 8 px. */
export function pixelateRegion(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  rect: Rect
): void {
  if (rect.width < 1 || rect.height < 1) return
  const block = Math.max(8, Math.round(Math.min(rect.width, rect.height) / 12))
  const smallW = Math.max(1, Math.round(rect.width / block))
  const smallH = Math.max(1, Math.round(rect.height / block))
  const temp = document.createElement('canvas')
  temp.width = smallW
  temp.height = smallH
  const tctx = temp.getContext('2d')!
  tctx.imageSmoothingEnabled = true
  tctx.drawImage(source, rect.x, rect.y, rect.width, rect.height, 0, 0, smallW, smallH)
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(temp, 0, 0, smallW, smallH, rect.x, rect.y, rect.width, rect.height)
  ctx.restore()
}

/** Texto legível sobre uma cor de fundo: branco nas escuras, quase preto nas claras. */
export function inkOn(color: string): string {
  const rgb = parseHex(color)
  if (!rgb) return '#ffffff'
  return relativeLuminance(rgb) > 0.45 ? '#0f172a' : '#ffffff'
}

function roundedRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number): void {
  const rad = Math.min(radius, r.width / 2, r.height / 2)
  ctx.beginPath()
  ctx.moveTo(r.x + rad, r.y)
  ctx.arcTo(r.x + r.width, r.y, r.x + r.width, r.y + r.height, rad)
  ctx.arcTo(r.x + r.width, r.y + r.height, r.x, r.y + r.height, rad)
  ctx.arcTo(r.x, r.y + r.height, r.x, r.y, rad)
  ctx.arcTo(r.x, r.y, r.x + r.width, r.y, rad)
  ctx.closePath()
}

/** Seta curva (0017): quadrática com a ponta alinhada à tangente final. */
function drawCurve(ctx: CanvasRenderingContext2D, start: Point, end: Point, width: number): void {
  const c = curveControl(start, end)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.quadraticCurveTo(c.x, c.y, end.x, end.y)
  ctx.stroke()
  drawArrowHead(ctx, c, end, Math.max(12, width * 4))
}

/** Régua (0017): traço com marcas nas pontas e a medida num rótulo escuro no meio. */
function drawRuler(ctx: CanvasRenderingContext2D, start: Point, end: Point, width: number): void {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const tick = Math.max(8, width * 3)
  ctx.beginPath()
  ctx.moveTo(start.x, start.y)
  ctx.lineTo(end.x, end.y)
  for (const p of [start, end]) {
    ctx.moveTo(p.x + nx * tick, p.y + ny * tick)
    ctx.lineTo(p.x - nx * tick, p.y - ny * tick)
  }
  ctx.stroke()

  const label = rulerLabel(start, end)
  const size = Math.max(12, Math.round(width * 3.5))
  ctx.font = `600 ${size}px "Cascadia Mono", Consolas, monospace`
  const tw = ctx.measureText(label).width
  const pad = size * 0.45
  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
  const box = { x: mid.x - tw / 2 - pad, y: mid.y - size / 2 - pad - tick * 1.6, width: tw + pad * 2, height: size + pad * 2 }
  ctx.fillStyle = 'rgba(17, 17, 17, 0.9)'
  roundedRect(ctx, box, size * 0.4)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(label, mid.x, box.y + box.height / 2 + 1)
}

/**
 * Desenha as anotações sobre um contexto já contendo a imagem base.
 * `baseImage` é necessária para o desfoque (fonte dos pixels originais).
 */
export function renderAnnotations(
  ctx: CanvasRenderingContext2D,
  baseImage: CanvasImageSource,
  annotations: Annotation[]
): void {
  for (const a of annotations) {
    ctx.save()
    if (a.kind === 'blur') {
      pixelateRegion(ctx, baseImage, a.rect)
    } else if (a.kind === 'redact') {
      // RN-11: opaco de verdade. Diferente do desfoque, nada do conteúdo original
      // permanece na imagem exportada — por isso `globalAlpha` não é tocado aqui.
      ctx.fillStyle = a.color
      ctx.fillRect(a.rect.x, a.rect.y, a.rect.width, a.rect.height)
    } else if (a.kind === 'freehand') {
      drawFreehand(ctx, a.points, a.color, a.strokeWidth)
    } else if (a.kind === 'shape') {
      ctx.strokeStyle = a.color
      ctx.lineWidth = a.strokeWidth
      ctx.lineCap = 'round'
      const x = Math.min(a.start.x, a.end.x)
      const y = Math.min(a.start.y, a.end.y)
      const w = Math.abs(a.end.x - a.start.x)
      const h = Math.abs(a.end.y - a.start.y)
      switch (a.tool) {
        case 'rect':
          ctx.strokeRect(x, y, w, h)
          break
        case 'ellipse':
          ctx.beginPath()
          ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
          ctx.stroke()
          break
        case 'line':
          ctx.beginPath()
          ctx.moveTo(a.start.x, a.start.y)
          ctx.lineTo(a.end.x, a.end.y)
          ctx.stroke()
          break
        case 'arrow':
          ctx.beginPath()
          ctx.moveTo(a.start.x, a.start.y)
          ctx.lineTo(a.end.x, a.end.y)
          ctx.stroke()
          drawArrowHead(ctx, a.start, a.end, Math.max(12, a.strokeWidth * 4))
          break
        case 'curve':
          drawCurve(ctx, a.start, a.end, a.strokeWidth)
          break
        case 'ruler':
          drawRuler(ctx, a.start, a.end, a.strokeWidth)
          break
        case 'highlight':
          ctx.globalAlpha = 0.35
          ctx.lineWidth = Math.max(a.strokeWidth * 6, 14)
          ctx.beginPath()
          ctx.moveTo(a.start.x, a.start.y)
          ctx.lineTo(a.end.x, a.end.y)
          ctx.stroke()
          break
      }
    } else if (a.kind === 'text') {
      ctx.fillStyle = a.color
      ctx.font = `bold ${a.fontSize}px "Segoe UI", sans-serif`
      ctx.textBaseline = 'top'
      const lines = a.text.split('\n')
      lines.forEach((line, i) => {
        ctx.fillText(line, a.x, a.y + i * a.fontSize * 1.25)
      })
    } else if (a.kind === 'callout') {
      // 0017: caixa arredondada da cor escolhida, texto que contrasta e a ponta no ponto apontado
      ctx.font = `600 ${a.fontSize}px "Segoe UI", sans-serif`
      const lines = a.text.split('\n')
      const lineH = a.fontSize * 1.25
      const textW = Math.max(...lines.map((l) => ctx.measureText(l).width))
      const pad = a.fontSize * 0.55
      const shape = calloutShape(a.tail, a.at, { width: textW, height: lines.length * lineH }, pad)
      ctx.fillStyle = a.color
      if (shape.tail) {
        ctx.beginPath()
        ctx.moveTo(shape.tail[0].x, shape.tail[0].y)
        ctx.lineTo(shape.tail[1].x, shape.tail[1].y)
        ctx.lineTo(shape.tail[2].x, shape.tail[2].y)
        ctx.closePath()
        ctx.fill()
      }
      roundedRect(ctx, shape.box, a.fontSize * 0.4)
      ctx.fill()
      ctx.fillStyle = inkOn(a.color)
      ctx.textBaseline = 'top'
      lines.forEach((line, i) => ctx.fillText(line, shape.box.x + pad, shape.box.y + pad + i * lineH))
    } else if (a.kind === 'magnify') {
      // 0017: a região de origem marcada, uma linha até o círculo e a região ampliada dentro dele
      const { source: src, center, zoom } = a
      const radius = (Math.max(src.width, src.height) * zoom) / 2
      const ring = Math.max(2, radius / 30)
      ctx.strokeStyle = a.color
      ctx.lineWidth = ring
      ctx.strokeRect(src.x, src.y, src.width, src.height)
      const sc = { x: src.x + src.width / 2, y: src.y + src.height / 2 }
      const ang = Math.atan2(center.y - sc.y, center.x - sc.x)
      ctx.beginPath()
      ctx.moveTo(sc.x, sc.y)
      ctx.lineTo(center.x - Math.cos(ang) * radius, center.y - Math.sin(ang) * radius)
      ctx.stroke()
      ctx.save()
      ctx.beginPath()
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2)
      ctx.clip()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2)
      ctx.imageSmoothingEnabled = false // ampliação nítida, pixel por pixel
      ctx.drawImage(
        baseImage,
        src.x,
        src.y,
        src.width,
        src.height,
        center.x - (src.width * zoom) / 2,
        center.y - (src.height * zoom) / 2,
        src.width * zoom,
        src.height * zoom
      )
      ctx.restore()
      ctx.beginPath()
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2)
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = ring * 2.2
      ctx.stroke()
      ctx.strokeStyle = a.color
      ctx.lineWidth = ring
      ctx.stroke()
    } else if (a.kind === 'step') {
      const radius = STEP_RADIUS_FACTOR + 8
      ctx.fillStyle = a.color
      ctx.beginPath()
      ctx.arc(a.x, a.y, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.font = `bold ${radius}px "Segoe UI", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(String(a.n), a.x, a.y + 1)
    }
    ctx.restore()
  }
}

/**
 * Recorta a seleção + anotações num canvas offscreen e exporta como dataURL (RN3).
 *
 * `beautify` é opcional: omitido (ou desligado), o resultado é idêntico ao de antes
 * da feature 0008 — é essa a garantia da RN-22.
 */
export function exportSelection(
  baseCanvas: HTMLCanvasElement,
  annotations: Annotation[],
  selection: Rect,
  format: 'png' | 'jpg',
  jpgQuality: number,
  beautify?: BeautifyOptions
): string {
  const out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(selection.width))
  out.height = Math.max(1, Math.round(selection.height))
  const ctx = out.getContext('2d')!
  // composição: imagem base + anotações, transladadas para a origem da seleção
  const composed = document.createElement('canvas')
  composed.width = baseCanvas.width
  composed.height = baseCanvas.height
  const cctx = composed.getContext('2d')!
  cctx.drawImage(baseCanvas, 0, 0)
  renderAnnotations(cctx, baseCanvas, annotations)
  ctx.drawImage(
    composed,
    selection.x,
    selection.y,
    selection.width,
    selection.height,
    0,
    0,
    out.width,
    out.height
  )

  const final = beautify?.enabled ? applyBeautify(out, beautify) : out
  const outFormat = beautify ? pickExportFormat(format, beautify) : format

  if (outFormat === 'jpg') {
    return final.toDataURL('image/jpeg', jpgQuality / 100)
  }
  return final.toDataURL('image/png')
}
