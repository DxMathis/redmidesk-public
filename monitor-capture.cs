using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Drawing.Drawing2D;
using System.Diagnostics;
using System.IO;
using System.Threading;
using System.Runtime.InteropServices;
public static class MonitorCapture {
 [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
 [StructLayout(LayoutKind.Sequential)] struct POINT { public int x,y; }
 [StructLayout(LayoutKind.Sequential)] struct CURSORINFO { public int size; public uint flags; public IntPtr cursor; public POINT position; }
 [StructLayout(LayoutKind.Sequential)] struct ICONINFO { [MarshalAs(UnmanagedType.Bool)] public bool icon; public uint hotX,hotY; public IntPtr mask,color; }
 [DllImport("user32.dll")] static extern bool GetCursorInfo(ref CURSORINFO info);
 [DllImport("user32.dll")] static extern bool GetIconInfo(IntPtr icon,out ICONINFO info);
 [DllImport("user32.dll")] static extern bool DrawIconEx(IntPtr dc,int x,int y,IntPtr icon,int width,int height,uint step,IntPtr brush,uint flags);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr handle);
 static IntPtr lastCursor=IntPtr.Zero;
 static Point hotspot=Point.Empty;
 static void DrawCursor(Graphics graphics,int screenX,int screenY,int width,int height) {
  CURSORINFO cursor=new CURSORINFO();cursor.size=Marshal.SizeOf(typeof(CURSORINFO));
  if(!GetCursorInfo(ref cursor)||(cursor.flags&1)==0||cursor.cursor==IntPtr.Zero)return;
  if(cursor.position.x<screenX||cursor.position.x>=screenX+width||cursor.position.y<screenY||cursor.position.y>=screenY+height)return;
  if(lastCursor!=cursor.cursor){ICONINFO icon;if(GetIconInfo(cursor.cursor,out icon)){try{hotspot=new Point((int)icon.hotX,(int)icon.hotY);lastCursor=cursor.cursor;}finally{if(icon.mask!=IntPtr.Zero)DeleteObject(icon.mask);if(icon.color!=IntPtr.Zero)DeleteObject(icon.color);}}}
  IntPtr dc=graphics.GetHdc();try{DrawIconEx(dc,cursor.position.x-screenX-hotspot.X,cursor.position.y-screenY-hotspot.Y,cursor.cursor,0,0,0,IntPtr.Zero,3);}finally{graphics.ReleaseHdc(dc);}
 }
 public static void Main(string[] args) {
  try {
   SetProcessDPIAware();
   if(args.Length!=6&&args.Length!=8)throw new ArgumentException("x y width height fps quality [outputWidth outputHeight] erforderlich");
   int x=int.Parse(args[0]),y=int.Parse(args[1]),w=int.Parse(args[2]),h=int.Parse(args[3]);
   int fps=Math.Max(5,Math.Min(30,int.Parse(args[4]))),quality=Math.Max(30,Math.Min(90,int.Parse(args[5])));
   if(w<100||h<100||w>4096||h>2160)throw new ArgumentException("Ungültige Bildschirmgröße");
   int outputWidth=args.Length==8?int.Parse(args[6]):w,outputHeight=args.Length==8?int.Parse(args[7]):h;
   if(outputWidth<1||outputWidth>w||outputHeight<1||outputHeight>h)throw new ArgumentException("Ungültige Übertragungsgröße");
   bool resize=outputWidth!=w||outputHeight!=h;
   ImageCodecInfo codec=null;foreach(var candidate in ImageCodecInfo.GetImageEncoders())if(candidate.MimeType=="image/jpeg")codec=candidate;
   using(var image=new Bitmap(w,h,PixelFormat.Format24bppRgb))
   using(var graphics=Graphics.FromImage(image))
   using(var scaled=resize?new Bitmap(outputWidth,outputHeight,PixelFormat.Format24bppRgb):null)
   using(var scaler=resize?Graphics.FromImage(scaled):null)
   using(var parameters=new EncoderParameters(1))
   using(var output=Console.OpenStandardOutput()) {
    parameters.Param[0]=new EncoderParameter(System.Drawing.Imaging.Encoder.Quality,(long)quality);
    if(resize)scaler.InterpolationMode=InterpolationMode.Bilinear;
    var clock=Stopwatch.StartNew();double deadline=0;
    while(true){
     graphics.CopyFromScreen(x,y,0,0,new Size(w,h),CopyPixelOperation.SourceCopy);
     DrawCursor(graphics,x,y,w,h);
     if(resize)scaler.DrawImage(image,new Rectangle(0,0,outputWidth,outputHeight));
     using(var jpeg=new MemoryStream()){
      (scaled??image).Save(jpeg,codec,parameters);byte[] payload=jpeg.ToArray(),header=BitConverter.GetBytes(payload.Length);
      output.Write(header,0,4);output.Write(payload,0,payload.Length);output.Flush();
     }
     deadline+=1000d/fps;double wait=deadline-clock.ElapsedMilliseconds;
     if(wait>0)Thread.Sleep((int)wait);else deadline=clock.ElapsedMilliseconds;
    }
   }
  } catch(IOException) {} catch(Exception error) {Console.Error.WriteLine(error.Message);Environment.ExitCode=1;}
 }
}
