# 0013 — Relatório de Testes

**Data:** 2026-11-29 · **Autor:** arc-tester (via arc-specfull)
**Resultado:** ✅ incluído na suíte do pacote v0.8 (472 passando, 2 pulados)

| Categoria | Arquivo | Casos |
|---|---|---|
| Unitário | `tests/unit/pacoteV08.test.ts` | CT-JA-01/02 |
| Componente | `tests/renderer/Overlay.test.tsx` | CT-FC-80..82 |
| Componente | `tests/renderer/SettingsForm.test.tsx` | CT-FC-30/31 |

Verificação real (Electron, teclado simulado): preselect `267,160 706×533` = moldura DWM da janela em foco (a janela externa com sombra era `260,160 720×540`). Script descartável, não mantido na suíte por mexer no teclado do runner.

Bugs encontrados: nenhum.
