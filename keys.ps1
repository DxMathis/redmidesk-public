param([Parameter(Mandatory=$true)][ValidateSet('play','previous','next','volume-up','volume-down','volume-mute','discord-mute','discord-deafen','task-view','show-desktop','screenshot','calculator','explorer','open-obs','open-spotify','open-discord')][string]$Action)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Threading;
public static class RedmiKeys {
 [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
 public static void Down(byte key) { keybd_event(key,0,0,UIntPtr.Zero); }
 public static void Up(byte key) { keybd_event(key,0,2,UIntPtr.Zero); }
 public static void Tap(byte key) { Down(key); Up(key); }
 public static void Combo(byte modifier,byte key) { try { Down(modifier); Tap(key); } finally { Up(modifier); } }
 [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public UNION data; }
 [StructLayout(LayoutKind.Explicit)] struct UNION { [FieldOffset(0)] public KEYBDINPUT keyboard; [FieldOffset(0)] public MOUSEINPUT mouse; }
 [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort vk,scan; public uint flags,time; public UIntPtr extra; }
 [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx,dy; public uint mouseData,flags,time; public UIntPtr extra; }
 [DllImport("user32.dll",SetLastError=true)] static extern uint SendInput(uint count,INPUT[] input,int size);
 [DllImport("user32.dll")] static extern uint MapVirtualKey(uint key,uint type);
 static void Scan(ushort scan,bool up) {
  INPUT input=new INPUT();input.type=1;input.data.keyboard.scan=scan;input.data.keyboard.flags=8u|(up?2u:0u);
  if(SendInput(1,new INPUT[]{input},Marshal.SizeOf(typeof(INPUT)))!=1)throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error(),"Windows hat die Tasteneingabe blockiert.");
 }
 public static void DiscordChord(byte key) {
  ushort scan=(ushort)MapVirtualKey(key,0);
  try { Scan(0x1D,false);Thread.Sleep(15);Scan(0x38,false);Thread.Sleep(15);Scan(0x2A,false);Thread.Sleep(40);Scan(scan,false);Thread.Sleep(65);Scan(scan,true);Thread.Sleep(25); }
  finally { Scan(0x2A,true);Thread.Sleep(10);Scan(0x38,true);Thread.Sleep(10);Scan(0x1D,true); }
 }
}
'@
switch ($Action) {
 'play' { [RedmiKeys]::Tap(0xB3) }
 'previous' { [RedmiKeys]::Tap(0xB1) }
 'next' { [RedmiKeys]::Tap(0xB0) }
 'volume-up' { [RedmiKeys]::Tap(0xAF) }
 'volume-down' { [RedmiKeys]::Tap(0xAE) }
 'volume-mute' { [RedmiKeys]::Tap(0xAD) }
 'show-desktop' { [RedmiKeys]::Combo(0x5B,0x44) }
 'task-view' { [RedmiKeys]::Combo(0x5B,0x09) }
 'screenshot' { try { [RedmiKeys]::Down(0x5B); [RedmiKeys]::Down(0x10); [RedmiKeys]::Tap(0x53) } finally { [RedmiKeys]::Up(0x10); [RedmiKeys]::Up(0x5B) } }
 'calculator' { Start-Process calc.exe }
 'explorer' { Start-Process explorer.exe }
 'open-obs' { Start-Process -FilePath 'C:\Program Files\obs-studio\bin\64bit\obs64.exe' -WorkingDirectory 'C:\Program Files\obs-studio\bin\64bit' }
 'open-spotify' { Start-Process 'spotify:' }
 'open-discord' { $update=Join-Path $env:LOCALAPPDATA 'Discord\Update.exe'; if (Test-Path -LiteralPath $update) { Start-Process -FilePath $update -ArgumentList '--processStart Discord.exe' } else { throw 'Discord ist nicht installiert.' } }
 'discord-deafen' {
  & (Join-Path $PSScriptRoot 'discord-controller.exe') deafen
  if ($LASTEXITCODE -ne 0) { throw 'Discord-Steuerung fehlgeschlagen.' }
 }
 'discord-mute' {
  & (Join-Path $PSScriptRoot 'discord-controller.exe') mute
  if ($LASTEXITCODE -ne 0) { throw 'Discord-Steuerung fehlgeschlagen.' }
 }
}
