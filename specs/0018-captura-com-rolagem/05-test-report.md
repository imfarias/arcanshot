# 0018 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/stitch.test.ts` | CT-ST-01..11 (inclui o caso real da barra de rolagem com muito branco) |
| Unitário / Windows real | `tests/main/scrollInput.test.ts` | CT-SP-01/02, CT-NI-01 (lê e reaplica o cursor), CT-NI-02 (fora do Windows) |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-88..91 |

**Verificação real** (Electron, mouse e teclado reais, com autorização do usuário): página de 150 faixas numeradas → imagem 706×6032, **150/150 faixas únicas e na ordem**, 21,8 s. Script descartável, não mantido na suíte por mexer no mouse do runner.

**Bug encontrado:** na primeira rodada real o resultado era só o primeiro quadro — o polegar da barra de rolagem mudava todas as linhas. `findOverlap` foi reescrito com voto por faixas (CT-ST-11 reproduz o caso). Passo e espera ajustados (50% → 70% da faixa; 320 → 260 ms): 29,8 s → 21,8 s.
