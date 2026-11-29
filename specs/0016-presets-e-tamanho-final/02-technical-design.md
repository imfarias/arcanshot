# 0016 — Desenho Técnico: Presets e Tamanho

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
Tudo puro em `src/shared/beautify.ts`: `OUTPUT_SIZES`, `resolveOutputSize`, `sanitizePresets`, `upsertPreset`, `removePreset`, `applyPreset`, `matchesPreset`, `MAX_OUTPUT_UPSCALE = 2`. `computeBeautifyLayout` ganha `image {x,y,width,height}`; com tamanho fixo escala e centraliza o bloco inteiro. O canvas desenha em `layout.image` com suavização alta.

## 2. Dados
`BeautifyOptions.outputSize`; `AppSettings.beautifyOutputSize`, `beautifyPresets: BeautifyPreset[]`. Persistência pelo `saveSettings` já existente.

## 3. Reutilização
`BeautifyPanel`, `applyBeautify`, `validateBeautify`, `mergeSettings`.
