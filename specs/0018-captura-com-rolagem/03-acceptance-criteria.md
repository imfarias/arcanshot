# 0018 — Critérios de Aceite

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

- **CA-01:** a página inteira sai numa imagem, na ordem, sem repetir nem pular trecho.
- **CA-02:** cabeçalho/rodapé fixos uma vez só (RN-01); barra de rolagem não atrapalha (RN-02).
- **CA-03:** Esc e o limite de altura param e abrem o resultado (FA-1/2).
- **CA-04:** rolou demais → recua e reduz o passo (FA-3).
- **CA-05:** cursor restaurado e faixa de status fora da imagem (RN-03).
- **CA-06:** o resultado abre no editor de imagem única, sem botão de rolar.

Cenários: CT-ST-01..11 (`stitch.test.ts`) · CT-SP-01/02, CT-NI-01/02 (`scrollInput.test.ts`) · CT-FC-88..91 (`Overlay.test.tsx`).
