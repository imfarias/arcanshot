# 0013 — Desenho Técnico: Janela Ativa por Atalho

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
`windowList.foregroundWindow()` (user32 `GetForegroundWindow` + a mesma descrição DWM da 0011) é lido junto da captura congelada. `selectCaptureWindows` decide se vale; vale → `OverlayInitData.preselect` (DIP). O overlay converte para px da imagem, recorta e entra direto na fase de edição.

## 2. Alternativas
| Alternativa | Por que não |
|---|---|
| Capturar só a janela com `desktopCapturer` tipo `window` | Perde as anotações/alças do editor e falha com janelas aceleradas por GPU |
| Salvar direto sem editor | O usuário escolheu abrir o editor com a janela pré-selecionada |

## 3. Reutilização
`windowList` (refatorado: `describe(hwnd)`), `selectCaptureWindows`/`toImageWindows` (0011), `HotkeyInput`, validação de atalhos de `settings.ts`.

## 4. Dados / Contratos
`AppSettings.hotkeyWindow: string` (default `Alt+PrintScreen`). `OverlayInitData.preselect?: Rect` (DIP). Sem canal IPC novo; o gatilho `'window'` usa `startCapture('area', settings, { activeWindow: true })`.

## 5. Riscos
Janela em foco pode ser do próprio app (excluída por handle). Em monitores de DPI distinto, a conversão usa o fator medido (MEMORY 2026-08-26).
