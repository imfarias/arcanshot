# 0015 — Fixar o Print na Tela

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado

## 1. Contexto e Objetivo
Para comparar ou copiar de uma referência, é útil deixar o print flutuando por cima das outras janelas.

## 2. Fluxo Principal
1. No editor, o usuário clica em **Fixar na tela**.
2. O editor fecha e o print (com anotações) aparece numa janela sem moldura, **sempre por cima**, no lugar exato da seleção e no tamanho real.
3. Na janela fixada: arrastar move; roda do mouse amplia/reduz; passar o mouse mostra a barra (Copiar, Transparência, Fechar).
4. **Esc** ou duplo clique fecha; **Ctrl+C** copia.

## 3. Fluxos Alternativos
- **FA-1 — Print maior que a tela:** reduzido para 90% da área útil.
- **FA-2 — Na re-edição da galeria / resultado da rolagem:** abre centralizado (não há seleção na tela real).
- **FA-3 — Falha:** aviso no editor, que continua aberto.

## 4. Regras de Negócio
- **RN-01:** a janela nunca sai da área útil do monitor, nem ao ampliar perto da borda.
- **RN-02:** transparência alterna 100% → 70% → 40% → 100%.
- **RN-03:** zoom mantém proporção e centro; lado mínimo 48 px.
- **RN-04:** vários prints podem ficar fixados ao mesmo tempo.
