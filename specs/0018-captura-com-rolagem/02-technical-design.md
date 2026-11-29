# 0018 — Desenho Técnico: Captura com Rolagem

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Abordagem
- `main/nativeInput.ts` (koffi, preguiçoso): `getCursor`, `setCursor`, `wheel(notches)` via `mouse_event` (`MOUSEEVENTF_WHEEL`, 120 por clique).
- `main/scrollCapture.ts`: esconde os overlays, janela de status com `setContentProtection(true)` (não sai nas fotos), Esc global, laço de até 80 passos: cursor no centro → roda → espera 260 ms → foto estável (`desktopCapturer` + `crop` + `toBitmap`) → `Stitcher.push`.
- `shared/stitch.ts` (puro): assinaturas por linha em **faixas verticais** (≤ 12, de 48 px); topo/base fixos = linhas iguais por inteiro; no meio, cada faixa vota no deslocamento que a casa (≥ 90% em ≥ 6 linhas com conteúdo); vale o mais votado com ao menos metade dos votos.
- `main/scrollPlan.ts` (puro): próximo passo para rolar ~70% da faixa visível, medido pelo que o último passo rolou de fato (1..10 cliques).

## 2. Alternativas
| Alternativa | Por que não |
|---|---|
| Casar linhas inteiras | O "polegar" da barra de rolagem desce enquanto o conteúdo sobe: nenhuma linha inteira casa. Falhou no teste real; trocado pelo voto por faixas. |
| Rolagem manual pelo usuário | O usuário escolheu a automática |
| `SendInput` / mensagens `WM_MOUSEWHEEL` à janela | `mouse_event` é mais simples e funciona em navegadores e apps Electron |

## 3. Contratos
| Canal | Entrada | Saída |
|---|---|---|
| `editor:scroll-capture` | `rect: Rect (DIP)` | `{ ok: true, frames } \| { ok: false, error }` |

`CaptureMode` + `'scroll'` (editor de imagem única, como `redit`).
