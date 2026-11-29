import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import type { BeautifyOptions, BeautifyPreset } from '@shared/beautify'
import {
  BACKGROUND_PRESETS,
  MAX_PADDING_PCT,
  MAX_PRESETS,
  MAX_PRESET_NAME,
  MIN_PADDING_PCT,
  OUTPUT_SIZES,
  matchesPreset
} from '@shared/beautify'

export interface BeautifyPanelProps {
  options: BeautifyOptions
  onChange: (patch: Partial<BeautifyOptions>) => void
  /** Devolve um dataUrl do resultado reduzido, ou null se não houver o que mostrar. */
  renderPreview: (options: BeautifyOptions) => string | null
  /** Presets salvos (0016). Sem `onSavePreset`, a seção de presets não aparece. */
  presets?: BeautifyPreset[]
  onApplyPreset?: (preset: BeautifyPreset) => void
  onSavePreset?: (name: string) => void
  onDeletePreset?: (name: string) => void
}

/** Rótulo curto do chip de tamanho; o completo vai no title. */
function sizeChip(id: string, label: string): string {
  if (id === 'auto') return 'Auto'
  return label.replace(/^[^\d]*/, '')
}

/** Amostra visual de um preset — reproduz sólido/gradiente/transparente em CSS. */
function swatchStyle(colors: string[], type: string): { background: string } {
  if (type === 'none') {
    return {
      background:
        'repeating-conic-gradient(#9ca3af 0% 25%, #e5e7eb 0% 50%) 50% / 10px 10px'
    }
  }
  if (type === 'gradient') {
    return { background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }
  }
  return { background: colors[0] }
}

export function BeautifyPanel(props: BeautifyPanelProps): ReactNode {
  const { options, onChange, renderPreview } = props
  const [preview, setPreview] = useState<string | null>(null)
  const [previewFailed, setPreviewFailed] = useState(false)
  const uid = useId()
  const paddingId = `${uid}-padding`
  const enabledId = `${uid}-enabled`
  const roundedId = `${uid}-rounded`
  const shadowId = `${uid}-shadow`
  const presetNameId = `${uid}-preset-name`
  const [presetName, setPresetName] = useState('')
  const presets = props.presets ?? []

  function savePreset(): void {
    const name = presetName.trim()
    if (!name || !props.onSavePreset) return
    props.onSavePreset(name)
    setPresetName('')
  }

  // RN-16: o preview reflete o resultado final; recalculado a cada ajuste.
  useEffect(() => {
    try {
      setPreview(renderPreview(options))
      setPreviewFailed(false)
    } catch {
      setPreview(null)
      setPreviewFailed(true)
    }
  }, [options, renderPreview])

  return (
    <div className="beautify-panel" data-testid="editor-beautify-panel" role="group" aria-label="Opções de embelezamento">
      <div className="beautify-preview">
        {preview ? (
          <img src={preview} alt="Prévia do acabamento" data-testid="editor-beautify-preview" />
        ) : (
          <p className="beautify-preview-empty" data-testid="editor-beautify-preview-empty">
            {previewFailed ? 'Não foi possível gerar a prévia' : 'Sem prévia disponível'}
          </p>
        )}
      </div>

      <div className="beautify-row">
        <input
          type="checkbox"
          id={enabledId}
          data-testid="editor-beautify-enabled"
          checked={options.enabled}
          onChange={(e) => onChange({ enabled: e.target.checked })}
        />
        <label htmlFor={enabledId}>Embelezar ao copiar/salvar</label>
      </div>

      <fieldset className="beautify-fieldset">
        <legend>Fundo</legend>
        <div className="beautify-swatches">
          {BACKGROUND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`beautify-swatch ${options.background === preset.id ? 'active' : ''}`}
              style={swatchStyle(preset.colors, preset.type)}
              aria-label={preset.label}
              aria-pressed={options.background === preset.id}
              title={preset.label}
              data-testid={`editor-beautify-bg-${preset.id}`}
              onClick={() => onChange({ background: preset.id })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className="beautify-fieldset">
        <legend>Tamanho final</legend>
        <div className="beautify-chips">
          {OUTPUT_SIZES.map((size) => (
            <button
              key={size.id}
              type="button"
              className={`beautify-chip ${options.outputSize === size.id ? 'active' : ''}`}
              aria-pressed={options.outputSize === size.id}
              aria-label={size.label}
              title={size.label}
              data-testid={`editor-beautify-size-${size.id}`}
              onClick={() => onChange({ outputSize: size.id })}
            >
              {sizeChip(size.id, size.label)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="beautify-row">
        <label htmlFor={paddingId}>Margem</label>
        <input
          type="range"
          id={paddingId}
          data-testid="editor-beautify-padding"
          min={MIN_PADDING_PCT}
          max={MAX_PADDING_PCT}
          step={1}
          value={options.padding}
          onChange={(e) => onChange({ padding: Number(e.target.value) })}
        />
        <span className="beautify-value" data-testid="editor-beautify-padding-value">
          {options.padding}%
        </span>
      </div>

      <div className="beautify-row">
        <input
          type="checkbox"
          id={roundedId}
          data-testid="editor-beautify-rounded"
          checked={options.rounded}
          onChange={(e) => onChange({ rounded: e.target.checked })}
        />
        <label htmlFor={roundedId}>Cantos arredondados</label>

        <input
          type="checkbox"
          id={shadowId}
          data-testid="editor-beautify-shadow"
          checked={options.shadow}
          onChange={(e) => onChange({ shadow: e.target.checked })}
        />
        <label htmlFor={shadowId}>Sombra</label>
      </div>

      {props.onSavePreset && (
        <fieldset className="beautify-fieldset" data-testid="editor-beautify-presets">
          <legend>Presets</legend>
          {presets.length > 0 ? (
            <div className="beautify-chips">
              {presets.map((preset) => (
                <span key={preset.name} className="preset-chip">
                  <button
                    type="button"
                    className={`beautify-chip ${matchesPreset(options, preset) ? 'active' : ''}`}
                    aria-pressed={matchesPreset(options, preset)}
                    data-testid={`editor-beautify-preset-${preset.name}`}
                    onClick={() => props.onApplyPreset?.(preset)}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    className="preset-remove"
                    aria-label={`Remover o preset ${preset.name}`}
                    title="Remover"
                    data-testid={`editor-beautify-preset-remove-${preset.name}`}
                    onClick={() => props.onDeletePreset?.(preset.name)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="beautify-hint">Salve o acabamento atual com um nome para usar de novo com um clique.</p>
          )}
          <div className="beautify-row preset-save">
            <label htmlFor={presetNameId} className="visually-hidden">
              Nome do preset
            </label>
            <input
              id={presetNameId}
              type="text"
              className="preset-name"
              placeholder="Ex.: Post no LinkedIn"
              maxLength={MAX_PRESET_NAME}
              value={presetName}
              data-testid="editor-beautify-preset-name"
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                // o editor escuta o teclado inteiro (Esc fecha, Ctrl+C copia): aqui a tecla é do campo
                e.stopPropagation()
                if (e.key === 'Enter') {
                  e.preventDefault()
                  savePreset()
                }
              }}
            />
            <button
              type="button"
              className="beautify-chip"
              data-testid="editor-beautify-preset-save"
              disabled={!presetName.trim()}
              onClick={savePreset}
            >
              Salvar
            </button>
          </div>
          {presets.length >= MAX_PRESETS && (
            <p className="beautify-hint">Até {MAX_PRESETS} presets: salvar outro substitui o mais antigo.</p>
          )}
        </fieldset>
      )}
    </div>
  )
}
