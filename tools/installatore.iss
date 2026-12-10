; Installatore Windows di Musicalia (Inno Setup 6)
#define NomeApp "Musicalia"
#define Versione "0.1.0"

[Setup]
AppId={{6C0B6E3A-6B5E-4B9B-9C55-4D5E3A7B1F21}
AppName={#NomeApp}
AppVersion={#Versione}
AppPublisher={#NomeApp}
DefaultDirName={autopf}\{#NomeApp}
DefaultGroupName={#NomeApp}
OutputDir=..\dist
OutputBaseFilename=Musicalia-installazione-windows
SetupIconFile=..\windows\runner\resources\app_icon.ico
UninstallDisplayIcon={app}\musicalia.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "italian"; MessagesFile: "compiler:Languages\Italian.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\build\windows\x64\runner\Release\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#NomeApp}"; Filename: "{app}\musicalia.exe"
Name: "{autodesktop}\{#NomeApp}"; Filename: "{app}\musicalia.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\musicalia.exe"; Description: "{cm:LaunchProgram,{#NomeApp}}"; Flags: nowait postinstall skipifsilent
