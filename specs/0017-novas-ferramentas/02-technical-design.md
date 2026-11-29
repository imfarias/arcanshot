# 0017 — Desenho Técnico: Novas Ferramentas

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
Geometria pura em `src/shared/annotationGeometry.ts`: `curveControl`, `quadPoint`, `rulerMeasure`, `rulerLabel`, `magnifyPlacement`, `calloutShape`. O render em `lib/editor.ts` ganha `drawCurve`, `drawRuler`, ramos de balão e lupa (clip circular + `drawImage` ampliado com `imageSmoothingEnabled = false`).

## 2. Dados
`ToolId` + `curve | ruler | callout | magnify`; `Annotation` + `callout { tail, at, text, color, fontSize }` e `magnify { source, center, zoom, color }`; curva e régua reaproveitam o formato de forma (start/end).

## 3. Reutilização
`TextInputLayer` (texto do balão), roving tabindex do `Toolbar`, `Icon`.
