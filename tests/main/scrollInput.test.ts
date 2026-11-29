import { describe, expect, it } from 'vitest'
import { MAX_NOTCHES, MIN_NOTCHES, scrollStepNotches } from '../../src/main/scrollPlan'
import { getCursor, inputAvailable, setCursor } from '../../src/main/nativeInput'

describe('scrollStepNotches (0018)', () => {
  it('CT-SP-01: mira ~70% da faixa visível pelo que cada clique rolou de fato', () => {
    // 3 cliques rolaram 300 px (100/clique); faixa de 800 → alvo 560 px → 6 cliques
    expect(scrollStepNotches(300, 3, 800)).toBe(6)
    // app que rola pouco por clique: mais cliques, até o máximo
    expect(scrollStepNotches(30, 3, 900)).toBe(MAX_NOTCHES)
    // app que rola muito: no mínimo 1
    expect(scrollStepNotches(600, 1, 400)).toBe(MIN_NOTCHES)
  })

  it('CT-SP-02: sem medida válida mantém o passo anterior', () => {
    expect(scrollStepNotches(0, 3, 800)).toBe(3)
    expect(scrollStepNotches(Number.NaN, 2, 800)).toBe(2)
    expect(scrollStepNotches(100, 0, 800)).toBe(MIN_NOTCHES)
  })
})

// Windows real: só lê e devolve o cursor ao mesmo lugar (não mexe na tela de quem roda o teste).
describe.runIf(process.platform === 'win32')('nativeInput (Windows real)', () => {
  it('CT-NI-01: lê a posição do cursor e a reaplica sem lançar', () => {
    expect(inputAvailable()).toBe(true)
    const p = getCursor()
    expect(p).not.toBeNull()
    expect(Number.isFinite(p!.x) && Number.isFinite(p!.y)).toBe(true)
    expect(setCursor(p!)).toBe(true)
  })
})

describe.runIf(process.platform !== 'win32')('nativeInput (fora do Windows)', () => {
  it('CT-NI-02: indisponível, sem lançar', () => {
    expect(inputAvailable()).toBe(false)
    expect(getCursor()).toBeNull()
  })
})
