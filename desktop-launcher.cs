using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
public class RedmiDeskLauncher {
 [STAThread] public static void Main() {
  string root=AppDomain.CurrentDomain.BaseDirectory;
  try { Process.Start(new ProcessStartInfo(Path.Combine(root,"runtime","RedmiDesk.exe")){WorkingDirectory=root,UseShellExecute=true}); }
  catch(Exception error) { MessageBox.Show(error.Message,"RedmiDesk"); }
 }
}
