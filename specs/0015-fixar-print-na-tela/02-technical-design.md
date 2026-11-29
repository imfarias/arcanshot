# 0015 — Desenho Técnico: Fixar na Tela

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
`main/pin.ts` cria um `BrowserWindow` frameless, `skipTaskbar`, `alwaysOnTop('floating')`, `setAspectRatio`, `showInactive`, carregando o renderer `pin/`. A geometria é pura em `main/pinLayout.ts` (`pinBounds`, `zoomBounds`, `nextOpacity`).

## 2. Decisão: arrasto manual
Uma região de arrasto do sistema (`-webkit-app-region: drag`) engole a roda e o duplo clique. O renderer mede o movimento do ponteiro e chama `pin:move-by(dx, dy)`.

## 3. Contratos
| Canal | Entrada | Saída |
|---|---|---|
| `editor:pin` | `dataUrl, anchor?: Rect (DIP)` | `{ ok } \| { ok: false, error }` |
| `pin:init` | — | `{ dataUrl } \| null` |
| `pin:close` / `pin:copy` | — | `void` / `{ ok }` |
| `pin:zoom` | `factor` | `void` |
| `pin:opacity` | `value?` (NaN alterna) | `number \| undefined` |
| `pin:move-by` | `dx, dy` (send) | — |
