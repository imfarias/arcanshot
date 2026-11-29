# 0017 — Novas Ferramentas: Régua, Balão, Lupa e Seta Curva

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado
**Relacionada a:** 0001, 0008 (anotações)

## 1. Ferramentas
| Ferramenta | Gesto | Resultado |
|---|---|---|
| **Seta curva** | arrastar | seta em arco (para cima num arrasto da esquerda para a direita) |
| **Régua** | arrastar | linha com a medida em px num rótulo escuro; na diagonal mostra também largura × altura |
| **Balão** | arrastar da coisa apontada até onde fica o texto (ou só clicar) e escrever | caixa arredondada com ponta apontando |
| **Lupa** | arrastar a região a ampliar | círculo com a região ampliada 2×, sem suavizar, ao lado da origem |

## 2. Regras de Negócio
- **RN-01:** a medida da régua é em px da imagem (não da tela).
- **RN-02:** a lupa fica **dentro da seleção** (direita, esquerda, abaixo, acima; senão a mais próxima), para não ser cortada no export.
- **RN-03:** lupa menor que 8 px é descartada.
- **RN-04:** balão sem texto (Esc) não cria anotação; texto do balão contrasta com a cor escolhida.
- **RN-05:** todas entram no desfazer/refazer e no export como as demais.
