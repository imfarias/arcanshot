# Componentes Reutilizáveis

> Antes de criar componente novo, procure aqui. Se criou um novo reutilizável, registre.

## Frontend
| Nome | Caminho | Propósito | Props principais | Usado em |
|---|---|---|---|---|
| Toolbar | `src/renderer/overlay/components/Toolbar.tsx` | Barra de ferramentas de anotação (role=toolbar, roving tabindex) | tool, color, stroke, canUndo/canRedo + callbacks | 0001 (overlay) |
| TextInputLayer | `src/renderer/overlay/components/TextInputLayer.tsx` | Caixa de digitação posicionada p/ anotação de texto | x, y, color, fontSizeCss, onCommit, onCancel | 0001 (overlay) |
| HotkeyInput | `src/renderer/settings/HotkeyInput.tsx` | Input readonly que captura combinação de teclas e produz acelerador Electron | id, value, onChange + aria props | 0002 (settings) |
| Magnifier | `src/renderer/overlay/components/Magnifier.tsx` | Lupa flutuante: pixels ampliados sem suavização, coordenadas e cor do pixel central | source, point, cssPerImage, viewport, onColorRead | 0008 (overlay) |
| BeautifyPanel | `src/renderer/overlay/components/BeautifyPanel.tsx` | Painel de acabamento com preview ao vivo: fundo, margem, cantos, sombra | options, onChange, renderPreview | 0008 (overlay) |
| ColorPanel | `src/renderer/overlay/components/ColorPanel.tsx` | Cores lidas pelo conta-gotas: HEX/RGB/HSL para copiar e contraste WCAG entre duas (0014) | picks, onCopy, onClear | 0014 (overlay) |
| Pin | `src/renderer/pin/Pin.tsx` | Janela do print fixado: arrastar, zoom pela roda, transparência, copiar, fechar (0015) | Recebe dados via `pinInit()` IPC | 0015 (pin) |
| Gallery | `src/renderer/gallery/Gallery.tsx` | Galeria de capturas em sequência: thumbnails arrastáveis, salvar em pasta, gerar PDF (com páginas padronizadas opcionais) | Recebe dados via `galleryInit()` IPC | 0005, 0009 (gallery) |

## Backend (serviços/utilitários compartilhados)
| Nome | Caminho | Propósito | Assinatura |
|---|---|---|---|
| SettingsStore | `src/main/settingsStore.ts` | Persistência JSON atômica com merge de defaults | `new SettingsStore(baseDir, picturesDir).load()/save(partial)` |
| DisplayCacheStore | `src/main/displayCacheStore.ts` | Cache JSON atômico de `DisplayInfo[]` (best-effort, nunca lança) | `new DisplayCacheStore(baseDir).load()/save(displays)` |
| overlayLayout | `src/main/overlayLayout.ts` | Geometria das janelas de overlay por modo de captura + fatiamento de capturas por janela (puro, sem Electron) | `planOverlayWindows(mode, displays, ctx)` / `pickCapturesForWindow(captures, displayId)` |
| CaptureSession | `src/main/captureSession.ts` | Buffer + timer de detecção de sequência de prints; dispara galeria com ≥ 2 items | `new CaptureSession(getTimeoutMs, onComplete).addCapture(dataUrl)/clearSession()` |
| saveImage | `src/main/saveImage.ts` | Salvamento com padrão de nome + anticolisão | `saveCapture(buf, {saveDir, filenamePattern, imageFormat, now?})` |
| filenamePattern | `src/shared/filenamePattern.ts` | Tokens %Y%m%d%H%M%S + sanitização + validação | `formatFilename(pattern, date)` / `validatePattern(p)` |
| geometry | `src/shared/geometry.ts` | Retângulos: normalize/clamp/scale/union/contains + composição multi-monitor (escala, posicionamento de display, DIP→CSS, viewport, posicionamento de toolbar) | funções puras |
| settings | `src/shared/settings.ts` | Defaults, merge tolerante e validação de AppSettings | `defaultSettings/mergeSettings/validateSettings` |
| beautify (puro) | `src/shared/beautify.ts` | Presets de fundo, geometria proporcional do acabamento, regra de formato, tamanhos finais e presets nomeados (0016) | `BACKGROUND_PRESETS/computeBeautifyLayout/pickExportFormat/validateBeautify/beautifyFromSettings` / `OUTPUT_SIZES/resolveOutputSize/upsertPreset/applyPreset` |
| beautify (canvas) | `src/renderer/overlay/lib/beautify.ts` | Aplica fundo, sombra e cantos arredondados sobre um recorte | `applyBeautify(canvas, opts)` / `roundRectPath(ctx, ...)` |
| ocr | `src/main/ocr.ts` | OCR do print (0012) com o Windows.Media.Ocr via PowerShell do sistema; nunca lança, sem Electron | `recognizeDataUrl(dataUrl): Promise<OcrOutcome>` / `parseOcrOutput` / `ocrScale` / `readPngSize` |
| windowPick | `src/shared/windowPick.ts` | Captura de janela por Ctrl+clique (0011), puro: filtra janelas que valem como alvo, hit-test e conversão DIP → px da imagem | `selectCaptureWindows(raw, { excludeHandles, screens })` / `pickWindowAt(windows, p)` / `toImageWindows(windows, origin, scale)` |
| windowList | `src/main/windowList.ts` | Janelas abertas via user32/dwmapi com koffi; carga preguiçosa, nunca lança, vazio fora do Windows | `listWindows(): RawWindow[]` (px físicos, de cima para baixo) / `foregroundWindow()` (0013) |
| color | `src/shared/color.ts` | Formatos de cor e contraste WCAG com arredondamento para baixo (0014) | `colorFormats(hex)` / `contrastRatio(a, b)` / `wcag(a, b)` / `formatRatio` |
| annotationGeometry | `src/shared/annotationGeometry.ts` | Geometria de seta curva, régua, lupa e balão (0017) | `curveControl` / `rulerLabel` / `magnifyPlacement(source, zoom, bounds)` / `calloutShape` |
| stitch | `src/shared/stitch.ts` | Emenda de quadros da rolagem com voto por faixas verticais; puro (0018) | `new Stitcher(first, maxHeight).push(frame)` / `findOverlap` / `rowSignatures` |
| scrollPlan | `src/main/scrollPlan.ts` | Passo adaptativo da roda (~70% da faixa visível), puro (0018) | `scrollStepNotches(lastShift, lastNotches, bandHeight)` |
| nativeInput | `src/main/nativeInput.ts` | Cursor e roda do mouse via user32/koffi; carga preguiçosa, nunca lança (0018) | `getCursor()` / `setCursor(p)` / `wheel(notches)` / `inputAvailable()` |
| scrollCapture | `src/main/scrollCapture.ts` | Captura com rolagem: esconde o editor, rola, fotografa, emenda e abre o resultado (0018) | `runScrollCapture(rect, settings)` |
| pinLayout | `src/main/pinLayout.ts` | Posição/zoom da janela fixada sempre dentro da área útil; puro (0015) | `pinBounds` / `zoomBounds(bounds, factor, area)` / `nextOpacity` |
| pin | `src/main/pin.ts` | Janelas de print fixado e seus canais IPC (0015) | `openPin(dataUrl, anchor?)` / `registerPinIpc()` |
| editor (modelo) | `src/renderer/overlay/lib/editor.ts` | Estado de anotações com undo/redo, render (inclui traço livre e tarja) e export com acabamento opcional | `createEditorState/addAnnotation/undo/redo/drawFreehand/exportSelection` |
| pdfBuilder | `src/main/pdfBuilder.ts` | PDF da sequência (uma página por captura), com páginas padronizadas opcionais e sobra pintada com o fundo do embelezar de cada imagem (0010); sem Electron | `planPdfPages(sizes, uniform)` / `buildPdf(inputs: (string \| { dataUrl, background? })[], { uniformSize })` |

## Hooks / Composables / Mixins
| Nome | Caminho | Propósito |
|---|---|---|
