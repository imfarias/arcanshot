# 0013 — Relatório de Implementação

**Data:** 2026-11-29 · **Autor:** arc-dev (via arc-specfull) · **Status:** ✅ Completo

## Arquivos
| Arquivo | Mudança |
|---|---|
| `src/main/windowList.ts` | `describe(hwnd)` extraído; `foregroundWindow()` |
| `src/main/overlay.ts` | `collectForeground`; `startCapture(mode, settings, { activeWindow })` monta `preselect` |
| `src/main/index.ts` | gatilho `'window'`, atalho `hotkeyWindow`, item da bandeja |
| `src/shared/types.ts`, `settings.ts` | `hotkeyWindow`, `preselect`; default e validação |
| `src/renderer/overlay/Overlay.tsx` | preselect → recorte → fase de edição |
| `src/renderer/settings/SettingsForm.tsx` | campo "Capturar janela ativa" |

## IDs e Acessibilidade
`settings-hotkey-window` com `label[for]` e erro em `aria-describedby`.
