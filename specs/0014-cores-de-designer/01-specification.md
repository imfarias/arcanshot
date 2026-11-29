# 0014 — Cores de Designer: HEX/RGB/HSL e Contraste WCAG

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado
**Relacionada a:** 0008 (conta-gotas e lupa)

## 1. Contexto e Objetivo
O conta-gotas da 0008 lê a cor, mas só serve para a anotação. Quem desenha telas quer copiar o código da cor e saber se duas cores passam no contraste de acessibilidade.

## 2. Fluxo Principal
1. Com o conta-gotas ativo, um painel "Cores" aparece junto da barra.
2. Cada clique registra a cor (até duas; a terceira substitui a mais antiga).
3. Cada cor mostra **HEX, RGB e HSL**, cada um com botão de copiar (vira "Copiado").
4. Com duas cores, o painel mostra a **razão de contraste** (ex.: "4,54:1"), uma amostra "Aa" e os selos AA/AAA para texto normal e grande.
5. "Limpar" esvazia o painel.

## 3. Regras de Negócio
- **RN-01:** contraste pela fórmula WCAG 2.x (luminância relativa), **arredondado para baixo** em 2 casas: 4,499 nunca aparece como AA.
- **RN-02:** AA normal ≥ 4,5; AA grande ≥ 3; AAA normal ≥ 7; AAA grande ≥ 4,5.
- **RN-03:** a 1ª cor é "Texto", a 2ª "Fundo".
- **RN-04:** o main só copia valores no formato hex, `rgb(…)` ou `hsl(…)`; outro texto é recusado.

## 4. Acessibilidade
Botões com nome ("Copiar HEX #1E1E2E"), selos com texto (✓/✕ + nível, não só cor), painel dentro do fluxo de teclado.

## 5. Fora de Escopo
Paletas salvas; sugestão automática de cor que passe.
