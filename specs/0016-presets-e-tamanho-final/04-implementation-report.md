# 0016 — Relatório de Implementação

**Data:** 2026-11-29 · **Autor:** arc-dev (via arc-specfull) · **Status:** ✅ Completo

| Arquivo | Mudança |
|---|---|
| `src/shared/beautify.ts` | tamanhos, presets, layout com `image` |
| `src/renderer/overlay/lib/beautify.ts` | desenho escalado |
| `BeautifyPanel.tsx`, `overlay.css` | chips de tamanho, seção de presets |
| `src/shared/settings.ts`, `types.ts` | campos novos e merge |
| `Overlay.tsx` | `persistPresets`, painéis que abrem para cima quando não cabem embaixo |

IDs: `editor-beautify-size-{id}`, `editor-beautify-preset-{nome}`, `editor-beautify-preset-remove-{nome}`, `editor-beautify-preset-name`, `editor-beautify-preset-save`.
