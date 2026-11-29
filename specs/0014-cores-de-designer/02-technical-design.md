# 0014 — Desenho Técnico: Cores

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
Regra pura em `src/shared/color.ts` (`colorFormats`, `relativeLuminance`, `contrastRatio`, `wcag`, `formatRatio`). Painel `ColorPanel.tsx` alimentado pelas leituras do conta-gotas (`picks`, máx. 2). Copiar via novo `copyColor(value)` → `editor:copy-color` (o `clipboard` só existe no main).

## 2. Reutilização
Leitura de pixel do `Magnifier` (0008), estilo dos painéis do embelezar, `Icon`.

## 3. Contratos
| Canal | Entrada | Saída |
|---|---|---|
| `editor:copy-color` | `value: string` (hex/rgb/hsl, validado por regex) | `{ ok } \| { ok: false, error }` |
