# 0018 — Captura com Rolagem Automática

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado

## 1. Contexto e Objetivo
Páginas, conversas e documentos longos não cabem numa tela. A captura com rolagem rola a área selecionada sozinha e emenda as fotos numa imagem só.

## 2. Fluxo Principal
1. O usuário seleciona a área que rola (ex.: o conteúdo de uma página) e clica em **Captura com rolagem**.
2. O editor some; uma faixa discreta "Rolando e capturando… Esc para parar" aparece (fica fora das fotos).
3. O app põe o cursor no centro da área, gira a roda, fotografa e emenda, até a página parar de mudar.
4. O resultado abre num editor de imagem única (ajustado à janela, com embelezar, anotações, fixar).

## 3. Fluxos Alternativos
- **FA-1 — Esc:** para na hora e abre o que já foi emendado.
- **FA-2 — Limite de 20.000 px de altura:** para e abre o resultado cortado no limite.
- **FA-3 — Rolou demais (sem sobreposição):** volta o que rolou e tenta com passos menores.
- **FA-4 — Área pequena demais (< 40 px) ou indisponível:** aviso no editor, que reaparece.
- **FA-5 — Re-edição da galeria / resultado de rolagem:** botão não aparece (a tela real não está atrás).

## 4. Regras de Negócio
- **RN-01:** cabeçalho e rodapé fixos da área aparecem uma vez só (no topo e no fim).
- **RN-02:** barra de rolagem e menus laterais fixos não impedem a emenda.
- **RN-03:** o cursor volta para onde estava no fim.
- **RN-04:** o passo se adapta ao app (cada um rola uma distância por clique da roda).
