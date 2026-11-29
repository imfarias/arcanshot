# ArcanShot

Captura de tela para Windows, do PrintScreen ao chat em segundos. Anote, desfoque o que é
privado e deixe o print pronto para compartilhar. Tudo fica no seu computador: sem conta,
sem nuvem, sem rastreamento.

- **Rápido:** área, janela ativa, tela atual ou todos os monitores, com atalhos globais e o app na bandeja.
- **Longo:** captura com rolagem que emenda a página inteira numa imagem só.
- **Claro:** setas (retas e curvas), retângulos, elipses, linhas, régua, texto, balão, lupa, marcador, desfoque, tarja e numeração de passos.
- **Bonito:** fundo, margem, sombra e cantos arredondados direto no editor, com presets salvos e tamanho final para redes (OG, quadrado, wide, story).

Site: [arcanshot.vfconsultoria.dev](https://arcanshot.vfconsultoria.dev)

## Desenvolvimento

```bash
npm install
npm run dev          # roda com hot-reload
npm test             # unit + integração + componente
npm run test:e2e     # E2E (Playwright + Electron, builda antes)
npm run lint
npm run typecheck
```

## Gerar instalador (.exe)

```bash
npm run dist
# saída: release/ArcanShot-Setup-<versão>.exe
```

> Sem certificado de code signing o Windows SmartScreen exibe aviso de "editor
> desconhecido" — clique em "Mais informações → Executar assim mesmo".

## Atalhos padrão

| Ação | Atalho |
|---|---|
| Capturar área | `PrintScreen` |
| Capturar a janela ativa | `Alt+PrintScreen` |
| Capturar tela atual | `Ctrl+PrintScreen` |
| Capturar todos os monitores | `Shift+PrintScreen` |

Na seleção de área, segure `Ctrl` para destacar a janela sob o mouse e clique para capturá-la inteira.

Para pegar o **texto** de um print, use o botão de OCR do editor (ou `Ctrl+Shift+C`): ele lê a
área selecionada com o reconhecimento de texto do próprio Windows, 100% offline, e copia como texto.

Também no editor:

- **Captura com rolagem:** selecione a área que rola e clique no botão de rolagem; o app rola sozinho e
  emenda tudo (`Esc` para parar).
- **Fixar na tela:** deixa o print flutuando por cima das janelas. Arraste para mover, roda do mouse
  para ampliar, duplo clique ou `Esc` fecha.
- **Conta-gotas e cores:** HEX, RGB e HSL para copiar e o contraste WCAG (AA/AAA) entre duas cores.

No editor: `Ctrl+C` copia, `Ctrl+S` salva, `Ctrl+Shift+S` salvar como, `Ctrl+Z`/`Ctrl+Y`
desfaz/refaz, `Esc` cancela.

Documentação de arquitetura e do pipeline de features: pasta [`specs/`](specs/).

## Apoie o projeto

O ArcanShot é gratuito e sem anúncios. Se ele te ajuda, considere uma doação via Pix, de qualquer valor:

<img src="site/web/public/pix-qr.svg" alt="QR code Pix para doar ao ArcanShot" width="200" />

Pix copia e cola:

```
00020126580014br.gov.bcb.pix01369f412e4b-b639-431e-a97a-847dee4789aa5204000053039865802BR5915VINICIUS FARIAS6006BRASIL62070503***6304AD63
```

Chave aleatória: `9f412e4b-b639-431e-a97a-847dee4789aa`. Também em [arcanshot.vfconsultoria.dev](https://arcanshot.vfconsultoria.dev/#apoie)
e no menu da bandeja do app (**Apoiar o projeto**).
