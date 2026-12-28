; Inno Setup Script for VIJU PRINT TRACKER (Windows 7 SP1, Windows 10, Windows 11)
#ifndef Arch
  #define Arch "x64"
#endif
#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppName=VIJU PRINT TRACKER
AppVersion={#AppVersion}
AppPublisher=VIJU Print Tracker
DefaultDirName={autopf}\VIJU Print Tracker
DefaultGroupName=VIJU PRINT TRACKER
OutputDir=..\dist
OutputBaseFilename=VIJU-PRINT-TRACKER-Setup-{#Arch}-v{#AppVersion}
Compression=lzma2
SolidCompression=yes
MinVersion=6.1sp1
PrivilegesRequired=admin

[Dirs]
Name: "{commonappdata}\VIJU Print Tracker"; Permissions: users-modify

[Files]
Source: "..\src\VijuPrintTracker.App\bin\{#Arch}\Release\net48\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\src\VijuPrintTracker.Service\bin\{#Arch}\Release\net48\VijuPrintTracker.Service.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\VIJU PRINT TRACKER"; Filename: "{app}\VIJU-PRINT-TRACKER.exe"
Name: "{commondesktop}\VIJU PRINT TRACKER"; Filename: "{app}\VIJU-PRINT-TRACKER.exe"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional icons:"
Name: "installservice"; Description: "Install background Windows Service (recommended)"; GroupDescription: "Background Monitoring:"

[Run]
Filename: "sc.exe"; Parameters: "create VijuPrintTracker binPath= ""\""{app}\VijuPrintTracker.Service.exe\"""" start= auto DisplayName= ""VIJU Print Tracker Monitoring Service"""; Flags: runhidden; Tasks: installservice
Filename: "sc.exe"; Parameters: "failure VijuPrintTracker reset= 86400 actions= restart/5000/restart/10000/restart/30000"; Flags: runhidden; Tasks: installservice
Filename: "sc.exe"; Parameters: "start VijuPrintTracker"; Flags: runhidden; Tasks: installservice
Filename: "{app}\VIJU-PRINT-TRACKER.exe"; Description: "Launch VIJU PRINT TRACKER Dashboard"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "sc.exe"; Parameters: "stop VijuPrintTracker"; Flags: runhidden
Filename: "sc.exe"; Parameters: "delete VijuPrintTracker"; Flags: runhidden
