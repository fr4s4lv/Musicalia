; Installatore Windows di Musicalia (Inno Setup 6)
#define NomeApp "Musicalia"
#define Versione "0.1.0"

[Setup]
ChangesAssociations=yes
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

[Registry]
; spartiti e composizioni si aprono con Musicalia (doppio clic e «Apri con»)
Root: HKA; Subkey: "Software\Classes\Musicalia.Spartito"; ValueType: string; ValueName: ""; ValueData: "Spartito"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\Musicalia.Spartito\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\musicalia.exe,0"
Root: HKA; Subkey: "Software\Classes\Musicalia.Spartito\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\musicalia.exe"" ""%1"""
Root: HKA; Subkey: "Software\Classes\.musicxml\OpenWithProgids"; ValueType: string; ValueName: "Musicalia.Spartito"; ValueData: ""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.mxl\OpenWithProgids"; ValueType: string; ValueName: "Musicalia.Spartito"; ValueData: ""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.mei\OpenWithProgids"; ValueType: string; ValueName: "Musicalia.Spartito"; ValueData: ""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.krn\OpenWithProgids"; ValueType: string; ValueName: "Musicalia.Spartito"; ValueData: ""; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.musicalia"; ValueType: string; ValueName: ""; ValueData: "Musicalia.Spartito"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueType: string; ValueName: "Musicalia.Spartito"; ValueData: ""; Flags: uninsdeletevalue
; voce «Leggi con Musicalia» nel menu del tasto destro dei PDF
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\Musicalia"; ValueType: string; ValueName: ""; ValueData: "Leggi con Musicalia"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\Musicalia"; ValueType: string; ValueName: "Icon"; ValueData: "{app}\musicalia.exe,0"
Root: HKA; Subkey: "Software\Classes\SystemFileAssociations\.pdf\shell\Musicalia\command"; ValueType: string; ValueName: ""; ValueData: """{app}\musicalia.exe"" ""%1"""
Root: HKA; Subkey: "Software\Classes\Applications\musicalia.exe\SupportedTypes"; ValueType: string; ValueName: ".pdf"; ValueData: ""; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\Applications\musicalia.exe\SupportedTypes"; ValueType: string; ValueName: ".musicxml"; ValueData: ""
Root: HKA; Subkey: "Software\Classes\Applications\musicalia.exe\SupportedTypes"; ValueType: string; ValueName: ".mxl"; ValueData: ""

[Run]
Filename: "{app}\musicalia.exe"; Description: "{cm:LaunchProgram,{#NomeApp}}"; Flags: nowait postinstall skipifsilent
