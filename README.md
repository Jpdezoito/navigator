# Meu Navegador - Base Inicial

Projeto base de um navegador moderno com arquitetura modular em Electron.

## Estrutura

- `src/main`: arquivos principais do processo principal (janela e bootstrap)
- `src/preload`: ponte segura entre renderer e processo principal
- `src/renderer`: interface visual e estilos
- `src/modules/interface`: composicao da interface principal
- `src/modules/abas`: base de gerenciamento de abas
- `src/modules/historico`: base de historico de navegacao
- `src/modules/favoritos`: base de favoritos
- `src/modules/downloads`: base de downloads
- `src/modules/configuracoes`: base de configuracoes
- `src/modules/utilitarios`: funcoes auxiliares
- `src/modules/navegador`: nucleo que integra os modulos

## Como executar

1. Instale as dependencias:

```bash
npm install
```

2. Inicie o aplicativo:

```bash
npm start
```

## Escopo atual

- Janela principal funcional
- Layout profissional com:
  - barra superior
  - barra de navegacao
  - espaco de abas
  - area principal de exibicao
- Modulos separados e prontos para implementacao futura
