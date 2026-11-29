import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { colorFormats, formatRatio, parseHex, wcag } from '@shared/color'

export interface ColorPanelProps {
  /** As cores lidas pelo conta-gotas, da mais antiga para a mais nova (no máximo 2). */
  picks: string[]
  onCopy: (value: string) => void
  onClear: () => void
}

const FORMATS = ['hex', 'rgb', 'hsl'] as const

/**
 * Painel de cores (0014): os formatos de cada cor lida, prontos para copiar, e o contraste
 * WCAG entre as duas últimas — a primeira como texto, a segunda como fundo.
 */
export function ColorPanel({ picks, onCopy, onClear }: ColorPanelProps): ReactNode {
  const [copied, setCopied] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  function copy(key: string, value: string): void {
    onCopy(value)
    setCopied(key)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(null), 1500)
  }

  const fg = picks.length === 2 ? parseHex(picks[0]) : null
  const bg = picks.length === 2 ? parseHex(picks[1]) : null
  const contrast = fg && bg ? wcag(fg, bg) : null

  return (
    <div className="color-panel" data-testid="editor-color-panel" role="group" aria-label="Cores lidas pelo conta-gotas">
      <div className="color-panel-head">
        <span className="color-panel-title">Cores</span>
        <button type="button" className="panel-link" data-testid="editor-color-clear" onClick={onClear}>
          Limpar
        </button>
      </div>

      {picks.map((hex, i) => {
        const f = colorFormats(hex)
        if (!f) return null
        return (
          <div key={`${i}-${hex}`} className="color-row" data-testid={`editor-color-pick-${i}`}>
            <span className="color-swatch" style={{ background: f.hex }} aria-hidden="true" />
            <span className="color-role">{picks.length === 2 ? (i === 0 ? 'Texto' : 'Fundo') : 'Cor'}</span>
            <div className="color-values">
              {FORMATS.map((fmt) => {
                const key = `${i}-${fmt}`
                return (
                  <button
                    key={fmt}
                    type="button"
                    className="color-value"
                    data-testid={`editor-color-copy-${i}-${fmt}`}
                    aria-label={`Copiar ${f[fmt]}`}
                    onClick={() => copy(key, f[fmt])}
                  >
                    {copied === key ? 'Copiado' : f[fmt]}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}

      {contrast && fg && bg ? (
        <div className="color-contrast" data-testid="editor-color-contrast">
          <span
            className="contrast-sample"
            style={{ color: picks[0], background: picks[1] }}
            aria-hidden="true"
          >
            Aa
          </span>
          <div className="contrast-info">
            <span className="contrast-ratio">Contraste {formatRatio(contrast.ratio)}</span>
            <div className="contrast-badges">
              <Badge ok={contrast.aaNormal} label="AA" hint="texto normal" />
              <Badge ok={contrast.aaLarge} label="AA" hint="texto grande" />
              <Badge ok={contrast.aaaNormal} label="AAA" hint="texto normal" />
              <Badge ok={contrast.aaaLarge} label="AAA" hint="texto grande" />
            </div>
          </div>
        </div>
      ) : (
        <p className="color-tip">Clique em mais uma cor para ver o contraste entre as duas.</p>
      )}
    </div>
  )
}

function Badge({ ok, label, hint }: { ok: boolean; label: string; hint: string }): ReactNode {
  return (
    <span className={`contrast-badge ${ok ? 'is-ok' : 'is-fail'}`} title={`${label} para ${hint}`}>
      {ok ? '✓' : '✕'} {label} <small>{hint}</small>
    </span>
  )
}
