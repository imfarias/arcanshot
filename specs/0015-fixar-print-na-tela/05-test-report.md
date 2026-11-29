# 0015 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/pacoteV08.test.ts` | CT-PN-01..06 |
| Componente | `tests/renderer/Pin.test.tsx` | CT-PI-01..08 |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-86, 87, 90 |

Electron real: janela `alwaysOnTop` na âncora, zoom e opacidade.

**Bug encontrado:** ampliar perto da borda levava a janela a `x = -70`. `zoomBounds` passou a receber a área útil e prender a janela dentro dela (CT-PN-06).
