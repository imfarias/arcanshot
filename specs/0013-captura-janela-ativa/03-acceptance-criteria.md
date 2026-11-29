# 0013 — Critérios de Aceite

**Data:** 2026-11-29 · **Autor:** arc-lider (Momento A, via arc-specfull)

## 1. Funcionais
- **CA-01:** Alt+PrintScreen abre o editor em edição com a janela em foco selecionada (RN-01/02).
- **CA-02:** sem janela válida, abre a seleção de área (FA-1).
- **CA-03:** janela na borda é recortada (FA-2).
- **CA-04:** o atalho é configurável e não pode repetir outro (RN-03).
- **CA-05:** a bandeja tem "Capturar janela ativa".

## 2. Cenários
Unitário CT-JA-01/02 (default e validação do atalho) · Componente CT-FC-80..82 (preselect, recorte, sem preselect) · CT-FC-30/31 em `SettingsForm.test.tsx` (campo e repetição).

## 3. Verificação real
Electron real com `keybd_event` de Alt+PrintScreen sobre uma janela conhecida: a seleção casa com a moldura DWM.

## 4. Definition of Done
- [x] CA-01..05 · [x] testes verdes · [x] lint/typecheck · [x] verificado no Electron real
