# 0014 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅ (suíte v0.8: 472 passando)

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/pacoteV08.test.ts` | CT-CO-01..05 |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-83..85, 101 |

Electron real: `copyColor('rgb(…)')` chega ao clipboard; texto qualquer é recusado.

Bug encontrado no teste: as duas leituras eram iguais porque a lupa só relê com o cursor em movimento — o teste passou a ler em posições diferentes (comportamento do app correto).
