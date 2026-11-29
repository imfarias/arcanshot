# 0017 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/pacoteV08.test.ts` | CT-AG-01..04 |
| Render | `tests/renderer/editorRender.test.ts` | CT-NR-01..05 |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-92..96, 101 |

**Bug encontrado:** a lupa era posicionada pelos limites da tela e podia ficar fora da seleção (cortada no export). Passou a usar a seleção (RN-02).
