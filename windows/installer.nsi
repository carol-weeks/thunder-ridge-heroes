; SPDX-License-Identifier: GPL-3.0-or-later
Unicode true
!include "MUI2.nsh"
Name "Thunder Ridge Heroes"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Thunder Ridge Heroes"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ThunderRidgeHeroes"
!define MUI_ICON "${SRC}/resources/app/icon.ico"
!insertmacro MUI_PAGE_LICENSE "${SRC}/LICENSE-THUNDER-RIDGE-HEROES.txt"
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\ThunderRidgeHeroes.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
Section
  SetOutPath "$INSTDIR"
  File /r "${SRC}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Thunder Ridge Heroes.lnk" "$INSTDIR\ThunderRidgeHeroes.exe" "" "$INSTDIR\resources\app\icon.ico"
  CreateShortcut "$DESKTOP\Thunder Ridge Heroes.lnk" "$INSTDIR\ThunderRidgeHeroes.exe" "" "$INSTDIR\resources\app\icon.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "Thunder Ridge Heroes"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Thunder Ridge Heroes.lnk"
  Delete "$DESKTOP\Thunder Ridge Heroes.lnk"
  RMDir /r "$LOCALAPPDATA\Programs\Thunder Ridge Heroes"
  DeleteRegKey HKCU "${UKEY}"
SectionEnd
