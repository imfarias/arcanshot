// Tamanho do passo da rolagem automática (0018). Puro, para testar.

export const MIN_NOTCHES = 1
export const MAX_NOTCHES = 10
/** Alvo: cada passo rola ~70% da faixa visível (sobram ~30% de sobreposição para casar). */
export const TARGET_BAND_SHARE = 0.7

/**
 * Próximo número de "cliques" da roda, a partir de quanto o último passo rolou de fato.
 * Cada app rola uma distância diferente por clique; medir e ajustar mantém a sobreposição
 * segura sem tirar fotos demais.
 */
export function scrollStepNotches(lastShift: number, lastNotches: number, bandHeight: number): number {
  if (!(lastShift > 0) || !(lastNotches > 0) || !(bandHeight > 0)) return lastNotches > 0 ? lastNotches : MIN_NOTCHES
  const perNotch = lastShift / lastNotches
  const want = Math.round((bandHeight * TARGET_BAND_SHARE) / perNotch)
  return Math.min(MAX_NOTCHES, Math.max(MIN_NOTCHES, want))
}
