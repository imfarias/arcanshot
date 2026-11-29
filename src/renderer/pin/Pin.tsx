import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import { Icon } from '../shared/Icon'

/** Passo do zoom pela roda do mouse. */
export const PIN_ZOOM_STEP = 1.1

/**
 * Print fixado na tela (0015). Arrastar move a janela, a roda amplia/reduz, duplo clique ou
 * Esc fecha, Ctrl+C copia. A barrinha aparece ao passar o mouse.
 */
export function Pin(): ReactNode {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [opacity, setOpacity] = useState(1)
  const [copied, setCopied] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    void window.arcanshot.pinInit().then((d) => {
      if (!d) return
      setDataUrl(d.dataUrl)
      setOpacity(d.opacity)
    })
    return () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
    }
  }, [])

  function copy(): void {
    void window.arcanshot.pinCopy().then((r) => {
      if (!r.ok) return
      setCopied(true)
      if (copiedTimer.current) clearTimeout(copiedTimer.current)
      copiedTimer.current = setTimeout(() => setCopied(false), 1500)
    })
  }

  function cycleOpacity(): void {
    void window.arcanshot.pinSetOpacity(Number.NaN).then((o) => {
      if (typeof o === 'number') setOpacity(o)
    })
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') void window.arcanshot.pinClose()
      else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
        e.preventDefault()
        copy()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>): void {
    if (e.button !== 0 || (e.target as HTMLElement).closest('.pin-bar')) return
    drag.current = { x: e.screenX, y: e.screenY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>): void {
    const start = drag.current
    if (!start) return
    const dx = e.screenX - start.x
    const dy = e.screenY - start.y
    if (dx === 0 && dy === 0) return
    drag.current = { x: e.screenX, y: e.screenY }
    window.arcanshot.pinMoveBy(dx, dy)
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>): void {
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  return (
    <div
      className="pin-root"
      data-testid="pin-root"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={(e) => {
        if (!(e.target as HTMLElement).closest('.pin-bar')) void window.arcanshot.pinClose()
      }}
      onWheel={(e) => void window.arcanshot.pinZoom(e.deltaY < 0 ? PIN_ZOOM_STEP : 1 / PIN_ZOOM_STEP)}
    >
      {dataUrl ? (
        <img className="pin-image" src={dataUrl} alt="Print fixado" draggable={false} data-testid="pin-image" />
      ) : (
        <p className="pin-loading" role="status">
          Carregando…
        </p>
      )}

      <div className="pin-bar" role="toolbar" aria-label="Ações do print fixado">
        <button type="button" className="pin-btn" data-testid="pin-copy" aria-label="Copiar" title="Copiar (Ctrl+C)" onClick={copy}>
          {copied ? <Icon name="check" size={16} /> : <Icon name="copy" size={16} />}
        </button>
        <button
          type="button"
          className="pin-btn pin-opacity"
          data-testid="pin-opacity"
          aria-label={`Transparência: ${Math.round(opacity * 100)}%`}
          title="Transparência"
          onClick={cycleOpacity}
        >
          {Math.round(opacity * 100)}%
        </button>
        <button
          type="button"
          className="pin-btn"
          data-testid="pin-close"
          aria-label="Fechar"
          title="Fechar (Esc ou duplo clique)"
          onClick={() => void window.arcanshot.pinClose()}
        >
          <Icon name="close" size={16} />
        </button>
      </div>
    </div>
  )
}
