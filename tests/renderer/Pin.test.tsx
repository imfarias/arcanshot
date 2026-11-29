// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { axe } from 'jest-axe'
import { PIN_ZOOM_STEP, Pin } from '../../src/renderer/pin/Pin'

const DATA = 'data:image/png;base64,PIN'

function fakeApi(overrides: Record<string, unknown> = {}) {
  const api = {
    pinInit: vi.fn().mockResolvedValue({ dataUrl: DATA, opacity: 1 }),
    pinClose: vi.fn().mockResolvedValue(undefined),
    pinCopy: vi.fn().mockResolvedValue({ ok: true }),
    pinZoom: vi.fn().mockResolvedValue(undefined),
    pinSetOpacity: vi.fn().mockResolvedValue(0.7),
    pinMoveBy: vi.fn(),
    ...overrides
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  window.arcanshot = api as any
  return api
}

beforeEach(() => {
  const w = window as unknown as Record<string, unknown>
  if (!w.PointerEvent) w.PointerEvent = window.MouseEvent
  // jsdom não implementa captura de ponteiro
  HTMLElement.prototype.setPointerCapture = vi.fn()
  HTMLElement.prototype.releasePointerCapture = vi.fn()
  HTMLElement.prototype.hasPointerCapture = vi.fn().mockReturnValue(true)
})

describe('Pin — print fixado (0015)', () => {
  it('CT-PI-01: mostra a imagem que o main guardou', async () => {
    fakeApi()
    render(<Pin />)
    expect(await screen.findByTestId('pin-image')).toHaveAttribute('src', DATA)
  })

  it('CT-PI-02: sem dados (janela órfã) fica no "Carregando" sem quebrar', async () => {
    fakeApi({ pinInit: vi.fn().mockResolvedValue(null) })
    render(<Pin />)
    expect(screen.getByRole('status')).toHaveTextContent('Carregando')
  })

  it('CT-PI-03: copiar, transparência e fechar chamam o main', async () => {
    const api = fakeApi()
    render(<Pin />)
    await screen.findByTestId('pin-image')

    fireEvent.click(screen.getByTestId('pin-copy'))
    await waitFor(() => expect(api.pinCopy).toHaveBeenCalledTimes(1))

    fireEvent.click(screen.getByTestId('pin-opacity'))
    await waitFor(() => expect(screen.getByTestId('pin-opacity')).toHaveTextContent('70%'))

    fireEvent.click(screen.getByTestId('pin-close'))
    expect(api.pinClose).toHaveBeenCalledTimes(1)
  })

  it('CT-PI-04: Esc e duplo clique fecham; Ctrl+C copia', async () => {
    const api = fakeApi()
    render(<Pin />)
    await screen.findByTestId('pin-image')
    fireEvent.keyDown(window, { key: 'c', ctrlKey: true })
    expect(api.pinCopy).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.doubleClick(screen.getByTestId('pin-root'))
    expect(api.pinClose).toHaveBeenCalledTimes(2)
  })

  it('CT-PI-05: a roda amplia e reduz', async () => {
    const api = fakeApi()
    render(<Pin />)
    const root = await screen.findByTestId('pin-root')
    fireEvent.wheel(root, { deltaY: -100 })
    fireEvent.wheel(root, { deltaY: 100 })
    expect(api.pinZoom.mock.calls).toEqual([[PIN_ZOOM_STEP], [1 / PIN_ZOOM_STEP]])
  })

  it('CT-PI-06: arrastar move a janela pelo quanto o mouse andou', async () => {
    const api = fakeApi()
    render(<Pin />)
    const root = await screen.findByTestId('pin-root')
    fireEvent.pointerDown(root, { button: 0, screenX: 100, screenY: 100, pointerId: 1 })
    fireEvent.pointerMove(root, { screenX: 130, screenY: 90, pointerId: 1 })
    fireEvent.pointerMove(root, { screenX: 135, screenY: 95, pointerId: 1 })
    fireEvent.pointerUp(root, { pointerId: 1 })
    fireEvent.pointerMove(root, { screenX: 300, screenY: 300, pointerId: 1 }) // já soltou: nada
    expect(api.pinMoveBy.mock.calls).toEqual([
      [30, -10],
      [5, 5]
    ])
  })

  it('CT-PI-07: clicar nos botões não arrasta nem fecha a janela', async () => {
    const api = fakeApi()
    render(<Pin />)
    await screen.findByTestId('pin-image')
    const btn = screen.getByTestId('pin-copy')
    fireEvent.pointerDown(btn, { button: 0, screenX: 10, screenY: 10, pointerId: 2 })
    fireEvent.pointerMove(btn, { screenX: 50, screenY: 50, pointerId: 2 })
    fireEvent.doubleClick(btn)
    expect(api.pinMoveBy).not.toHaveBeenCalled()
    expect(api.pinClose).not.toHaveBeenCalled()
  })

  it('CT-PI-08: sem violações de acessibilidade (axe)', async () => {
    fakeApi()
    const { container } = render(<Pin />)
    await screen.findByTestId('pin-image')
    expect(await axe(container)).toHaveNoViolations()
  })
})
