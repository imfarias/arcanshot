# 0016 — Presets do Embelezar e Tamanho Final

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado
**Relacionada a:** 0008 (embelezar)

## 1. Contexto e Objetivo
Quem posta sempre no mesmo lugar repete a mesma combinação de fundo/margem/cantos/sombra e precisa de imagens no tamanho exato da rede (OG, quadrado, story).

## 2. Fluxo Principal
1. No painel do embelezar, a seção **Tamanho final** oferece: Automático, OG 1200×630, Quadrado 1080×1080, Wide 1920×1080, Story 1080×1920.
2. Com um tamanho fixo, a imagem final tem exatamente esse tamanho; a captura com o acabamento é escalada e centralizada sobre o fundo.
3. Na seção **Presets**, o usuário digita um nome e salva a combinação atual (incluindo o tamanho).
4. Clicar num preset aplica tudo e liga o embelezar; o "×" remove.

## 3. Regras de Negócio
- **RN-01:** "Automático" mantém o comportamento da 0008 (captura + margem).
- **RN-02:** a captura nunca é distorcida e não é ampliada mais que 2×.
- **RN-03:** até 12 presets; nome de 1 a 40 caracteres; mesmo nome substitui; acima do limite sai o mais antigo.
- **RN-04:** presets e o tamanho escolhido ficam salvos nas configurações; lixo no arquivo é filtrado.
- **RN-05:** digitar o nome não aciona atalhos do editor (Esc, letras das ferramentas).
