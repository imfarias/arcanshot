# 0016 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/pacoteV08.test.ts` | CT-BO-01..04, CT-BP-01..05 |
| Render | `tests/renderer/editorRender.test.ts` | CT-NR-06 |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-97..100 |

**Bug encontrado na verificação visual:** com presets, o painel passava da borda de baixo da tela. Os painéis agora abrem para cima quando falta espaço e têm altura máxima com rolagem.
