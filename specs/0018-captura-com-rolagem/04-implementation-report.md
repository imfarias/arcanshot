# 0018 — Relatório de Implementação

**Data:** 2026-11-29 · **Autor:** arc-dev (via arc-specfull) · **Status:** ✅ Completo

| Arquivo | Mudança |
|---|---|
| `src/shared/stitch.ts` | novo: assinaturas por faixa, `findOverlap`, `Stitcher` |
| `src/main/scrollPlan.ts`, `src/main/nativeInput.ts`, `src/main/scrollCapture.ts` | novos |
| `src/main/overlay.ts` | `hideOverlays`/`showOverlays`; `openImageEditor(..., 'scroll')` |
| `src/main/ipc.ts`, `src/preload/index.ts` | `editor:scroll-capture` / `scrollCapture` |
| `Toolbar.tsx`, `Icon.tsx`, `Overlay.tsx` | botão `editor-scroll` (desabilitado enquanto rola), modo `scroll` |
