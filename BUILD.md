# Build e Instalador Windows - Meu Navegador

## Arquivo principal do navegador
- Electron entrypoint: `src/main/main.js`
- Janela principal: `src/main/window/createMainWindow.js`
- Interface: `src/renderer/index.html`
- Preload: `src/preload/preload.cjs`

## Assets obrigatorios para producao
- `build-assets/icon.ico` - icone do executavel e do instalador
- `build-assets/icon.png` - icone usado em runtime na janela
- `src/**/*` - codigo principal da aplicacao
- `package.json` - metadados e scripts do projeto
- `installer.nsh` - customizacao do instalador NSIS
- `electron-builder.yml` - configuracao do empacotamento

## Dependencias do projeto
- `electron`
- `electron-builder`

## O que NAO vai para producao
- `.venv/`
- `node_modules/.cache/`
- `tests`, `examples`, `*.map`, `*.log`
- backend Python legado
- arquivos de desenvolvimento do VS Code

## Ajustes feitos para distribuicao real
- O app agora define nome e `AppUserModelID` no Windows.
- O executavel usa icone dedicado.
- O instalador NSIS cria atalho na Area de Trabalho e no Menu Iniciar.
- O app pode ser desinstalado pelo Windows.
- O backend de protecao do navegador passou a ter motor interno em JavaScript.
- O app empacotado nao depende de Python instalado na maquina do usuario.
- O icone PNG foi incluido como recurso de runtime.
- O build foi separado em configuracao dedicada no arquivo `electron-builder.yml`.

## Estrutura final recomendada
```text
meunavegador/
├── build-assets/
│   ├── icon.ico
│   └── icon.png
├── scripts/
│   ├── build-unpacked.ps1
│   └── build-windows.ps1
├── src/
│   ├── main/
│   ├── modules/
│   ├── preload/
│   └── renderer/
├── BUILD.md
├── electron-builder.yml
├── installer.nsh
├── package.json
└── package-lock.json
```

## Como compilar
### Opcao 1: build completo com instalador
```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\build-windows.ps1
```

### Opcao 2: build unpacked para teste
```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\build-unpacked.ps1
```

### Opcao 3: comandos diretos
```powershell
npm install
npm run dist
```

## Requisito importante da maquina de build
Para gerar o instalador com `electron-builder` no Windows, a maquina que compila precisa ter um destes cenarios:
- Windows Developer Mode habilitado
- PowerShell aberto como Administrador

Motivo:
- o `electron-builder` extrai ferramentas de assinatura em cache usando symlinks
- sem esse privilegio, o build falha antes de gerar o pacote final

## Saidas esperadas
Depois do build completo, a pasta `dist/` deve conter:
- `Meu Navegador-Setup-1.0.0-x64.exe`
- `Meu Navegador-Portable-1.0.0-x64.exe`
- `win-unpacked/`

## Instalacao para o usuario final
O usuario final precisa apenas executar:
- `Meu Navegador-Setup-1.0.0-x64.exe`

O instalador faz:
- copia dos arquivos para a pasta de instalacao escolhida
- criacao de atalho na Area de Trabalho
- criacao de atalho no Menu Iniciar
- registro correto do nome do app e do icone
- criacao de desinstalador visivel no Windows

## Observacao sobre dados do usuario
Os dados do app continuam em caminhos apropriados do Electron no perfil do usuario:
- configuracoes e armazenamento local em `AppData`
- downloads no diretorio padrao de Downloads do Windows, a menos que o usuario altere isso no app

## Status de validacao
- `npm start` validado com sucesso apos os ajustes
- backend interno validado sem dependencia obrigatoria de Python
- configuracao de empacotamento pronta
- build final nao foi concluido nesta sessao por falta de privilegio de symlink no Windows desta maquina
