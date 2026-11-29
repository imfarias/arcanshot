# 0013 — Capturar a Janela Ativa por Atalho

**Data:** 2026-11-29 · **Autor:** arc-requisito (via arc-specfull)
**Status:** Aprovado
**Relacionada a:** 0011 (captura de janela por Ctrl+clique), 0002 (atalhos)

## 1. Contexto e Objetivo
Capturar a janela em que se está trabalhando hoje pede abrir a seleção e dar Ctrl+clique (0011). Um atalho próprio leva direto ao editor com a janela em foco já selecionada.

## 2. Atores
Usuário; main process (atalho global, janela em foco); editor de captura.

## 3. Pré-condições
Windows 10/11; app rodando na bandeja; atalho livre (não usado por outro app).

## 4. Fluxo Principal
1. O usuário aperta **Alt+PrintScreen** (padrão, configurável).
2. A tela é congelada como na captura de área.
3. O editor abre **já em edição**, com a seleção igual à moldura visível da janela em foco (sem a sombra do Windows).
4. A partir daí tudo funciona como numa seleção normal (anotar, copiar, salvar, ajustar as alças).

## 5. Fluxos Alternativos
- **FA-1 — Nenhuma janela válida em foco** (área de trabalho, barra de tarefas, janela do próprio app): abre a seleção de área comum.
- **FA-2 — Janela passando da borda da tela:** a seleção é recortada à imagem.
- **FA-3 — Atalho ocupado por outro app:** aviso na bandeja como nos outros atalhos (0002).
- **FA-4 — Pela bandeja:** item "Capturar janela ativa" faz o mesmo.

## 6. Tela(s)
| # | Campo | Label | Tipo | Default | Validação | Acessibilidade | Observações |
|---|---|---|---|---|---|---|---|
| 1 | Atalho | "Capturar janela ativa" | HotkeyInput | `Alt+PrintScreen` | não pode repetir outro atalho | `label[for]`, `aria-describedby` no erro, `data-testid="settings-hotkey-window"` | Nas Configurações, junto dos outros atalhos |

## 7. Regras de Negócio
- **RN-01:** a janela alvo é a em foco **no instante** do atalho, filtrada pelas mesmas regras da 0011 (visível, não minimizada, não é do app).
- **RN-02:** a seleção usa a moldura visível (DWM), não a área com sombra.
- **RN-03:** o atalho é validado contra os demais (sem repetição).

## 8. Fora de Escopo
Capturar uma janela escondida atrás de outras; capturar só a área cliente.
