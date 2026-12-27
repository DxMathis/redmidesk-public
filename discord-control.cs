using System;
using System.Diagnostics;
using System.Threading;
using System.Windows.Automation;
using System.Web.Script.Serialization;
using System.Runtime.InteropServices;
public static class DiscordControl {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
 [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window,int command);
 [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr window);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,IntPtr process);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 [DllImport("user32.dll")] static extern bool AttachThreadInput(uint from,uint to,bool attach);
 [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
 [DllImport("user32.dll")] static extern uint MapVirtualKey(uint key,uint type);
 static void Key(byte key,bool up){keybd_event(key,(byte)MapVirtualKey(key,0),up?2u:0u,UIntPtr.Zero);}
 static void Shortcut(byte key){try{Key(0x11,false);Thread.Sleep(20);Key(0x10,false);Thread.Sleep(40);Key(key,false);Thread.Sleep(70);Key(key,true);Thread.Sleep(30);}finally{Key(0x10,true);Key(0x11,true);}}
 static void Activate(AutomationElement root){IntPtr window=rootWindow;if(IsIconic(window))ShowWindowAsync(window,9);SetForegroundWindow(window);if(GetForegroundWindow()!=window){uint ours=GetCurrentThreadId(),other=GetWindowThreadProcessId(GetForegroundWindow(),IntPtr.Zero);bool attached=other!=0&&AttachThreadInput(ours,other,true);try{BringWindowToTop(window);SetForegroundWindow(window);}finally{if(attached)AttachThreadInput(ours,other,false);}}Thread.Sleep(60);if(GetForegroundWindow()!=window)throw new Exception("Discord konnte nicht aktiviert werden. Bitte einmal das Discord-Fenster öffnen.");}
 static object diagnostic=null;
 static IntPtr rootWindow=IntPtr.Zero;
 static AutomationElement Root() {
  foreach(Process process in Process.GetProcessesByName("Discord")) {
   if(process.MainWindowHandle!=IntPtr.Zero){rootWindow=process.MainWindowHandle;return AutomationElement.FromHandle(rootWindow);}
  }
  throw new Exception("Discord ist nicht geöffnet. Bitte Discord starten.");
 }
 static AutomationElement Find(AutomationElement root,string[] names) {
  foreach(string name in names) {
   AutomationElement control=root.FindFirst(TreeScope.Descendants,new PropertyCondition(AutomationElement.NameProperty,name));
   if(control!=null)return control;
  }
  throw new Exception("Discord-Schalter nicht gefunden. Bitte das Discord-Hauptfenster öffnen und die Einstellungen schließen.");
 }
 static bool? State(AutomationElement element) {
  object value=element.GetCurrentPropertyValue(TogglePattern.ToggleStateProperty,true);
  if(value==AutomationElement.NotSupported)return null;
  return (ToggleState)value==ToggleState.On;
 }
 [MTAThread] public static void Main(string[] args) {
  var json=new JavaScriptSerializer();
  try {
   SetProcessDPIAware();
   string action=args.Length==1?args[0]:"status";
   if(action!="status"&&action!="mute"&&action!="deafen")throw new Exception("Unbekannter Discord-Befehl.");
   AutomationElement root=Root();
   AutomationElement mute=Find(root,new string[]{"Stummschalten","Mute","Unmute","Stummschaltung aufheben"});
   AutomationElement deafen=Find(root,new string[]{"Ein- und Ausgabe deaktivieren","Deafen","Undeafen","Ein- und Ausgabe aktivieren"});
   bool? beforeMute=State(mute),beforeDeafen=State(deafen);string controlName="";
   if(action!="status") {
    AutomationElement target=action=="mute"?mute:deafen;
    controlName=target.Current.Name;
    IntPtr previous=GetForegroundWindow();
    try {
    Activate(root);Thread.Sleep(180);
    bool? before=action=="mute"?beforeMute:beforeDeafen;
    for(int attempt=0;attempt<2;attempt++){
     if(State(target)!=before)break;
     Shortcut(action=="mute"?(byte)0x4D:(byte)0x44);
     for(int i=0;i<25;i++){Thread.Sleep(40);if(State(target)!=before)break;}
    }
    } finally {if(previous!=IntPtr.Zero&&GetForegroundWindow()!=previous)SetForegroundWindow(previous);}
   }
   bool? muted=State(mute),deafened=State(deafen);
   diagnostic=new {action=action,control=controlName,beforeMuted=beforeMute,beforeDeafened=beforeDeafen,muted=muted,deafened=deafened};
   if(action!="status"&&(action=="mute"?muted==beforeMute:deafened==beforeDeafen))throw new Exception("Discord hat den Schaltvorgang nicht bestätigt. Bitte Einstellungen schließen und erneut versuchen.");
   Console.WriteLine(json.Serialize(new {ok=true,muted=muted,deafened=deafened,beforeMuted=beforeMute,beforeDeafened=beforeDeafen,control=controlName,window=rootWindow.ToInt64(),uiaWindow=root.Current.NativeWindowHandle,foreground=GetForegroundWindow().ToInt64(),method="Discord-Standardkürzel mit Zustandsprüfung"}));
  }catch(Exception error){Console.WriteLine(json.Serialize(new {ok=false,error=error.Message,diagnostic=diagnostic}));Environment.ExitCode=1;}
 }
}
