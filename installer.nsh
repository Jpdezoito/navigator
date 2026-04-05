; Script customizado NSIS para Meu Navegador
; Este arquivo é gerado automaticamente pelo electron-builder
; Customizações aqui são aplicadas ao instalador final

; Configurações de Licença (opcional)
; !include "MUI2.nsh"

; Instruções de pré-instalação
Function .onInit
  ; Verificar se é Windows 7+
  ${GetWindowsVersion} $0
  ${If} $0 < 6.1
    MessageBox MB_OK "Este programa requer Windows 7 ou superior."
    Quit
  ${EndIf}
  
  ; Verificar se já existe instalação
  ReadRegStr $0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\${productName}" "InstallLocation"
  ${If} $0 != ""
    MessageBox MB_YESNO "O programa aparentemente já está instalado em:$\n$0$\n$\nDeseja continuar a instalar de qualquer forma?" IDYES SkipUninstall
    Quit
    SkipUninstall:
  ${EndIf}
FunctionEnd

; Instruções pós-instalação
Function .onInstSuccess
  MessageBox MB_YESNO "Instalação concluída com sucesso!$\n$\nDeseja iniciar ${productName} agora?" IDNO NoStart
    Exec "$INSTDIR\${productName}.exe"
  NoStart:
FunctionEnd
