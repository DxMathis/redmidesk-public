package com.redmidesk.companion;
import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.os.Handler;
import android.os.Looper;
import android.view.Surface;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.view.WindowManager;
import android.view.View;
import android.widget.TextView;
import java.util.Arrays;

public class MainActivity extends Activity {
 private WebView web;
 private PermissionRequest pending;
 private final Handler retries = new Handler(Looper.getMainLooper());
 private String connectionUrl;
 private boolean visible = false, waiting = false;
 private final Runnable retry = new Runnable(){ public void run(){
  if(visible && waiting && web!=null && connectionUrl!=null){waiting=false;web.loadUrl(connectionUrl);}
 }};
 private void applyOrientation(){
  int mode=getPreferences(MODE_PRIVATE).getInt("orientation",ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
  setRequestedOrientation(mode);
 }
 private void rotate(){
  int current=getWindowManager().getDefaultDisplay().getRotation();
  int mode=current==Surface.ROTATION_90?ActivityInfo.SCREEN_ORIENTATION_REVERSE_LANDSCAPE:ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
  getPreferences(MODE_PRIVATE).edit().putInt("orientation",mode).apply();
  applyOrientation();
 }
 private boolean command(Uri uri){
  if(uri==null||!"redmidesk".equals(uri.getScheme()))return false;
  if("rotate".equals(uri.getHost()))rotate();
  else if("retry".equals(uri.getHost())&&connectionUrl!=null){retries.removeCallbacks(retry);waiting=false;web.loadUrl(connectionUrl);}
  return true;
 }
 private boolean german(){return "de".equals(java.util.Locale.getDefault().getLanguage());}
 private void waitForConnection(){
  if(connectionUrl==null || web==null)return;
  waiting=true;
  web.loadDataWithBaseURL(null,german()?"<html lang='de'><meta name='viewport' content='width=device-width,initial-scale=1'><body style='background:#0d1220;color:white;font:18px sans-serif;padding:24px'><h2>Warte auf RedmiDesk</h2><p>USB-Kabel und USB-Debugging pruefen. Starte RedmiDesk am PC. Die App versucht automatisch, sich wieder zu verbinden.</p><a style='color:#9edbff' href='redmidesk://retry'>Neu verbinden</a> &nbsp; <a style='color:#9edbff' href='redmidesk://rotate'>Bildschirm drehen</a></body></html>":"<html lang='en'><meta name='viewport' content='width=device-width,initial-scale=1'><body style='background:#0d1220;color:white;font:18px sans-serif;padding:24px'><h2>Waiting for RedmiDesk</h2><p>Check USB cable and USB debugging. Start RedmiDesk on the PC. The app will try to reconnect automatically.</p><a style='color:#9edbff' href='redmidesk://retry'>Reconnect</a> &nbsp; <a style='color:#9edbff' href='redmidesk://rotate'>Rotate display</a></body></html>","text/html","UTF-8",null);
  retries.removeCallbacks(retry);
  if(visible)retries.postDelayed(retry,3000);
 }
 private void immersive(){getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);}
 @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)immersive();}
 private boolean trusted(Uri uri) {
  return uri != null && "http".equals(uri.getScheme()) && "127.0.0.1".equals(uri.getHost()) && uri.getPort()==17839;
 }
 @Override public void onCreate(Bundle saved) {
  super.onCreate(saved);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  applyOrientation();
  immersive();
  web=new WebView(this);setContentView(web);
  web.setBackgroundColor(0xff0d1220);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setDomStorageEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.getSettings().setMediaPlaybackRequiresUserGesture(false);
  web.setWebViewClient(new WebViewClient(){
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){Uri u=request.getUrl();if(request.isForMainFrame()&&command(u))return true;if(!request.isForMainFrame()&&"http".equals(u.getScheme())&&"127.0.0.1".equals(u.getHost())&&u.getPort()==17840)return false;return !trusted(u);}
   @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){
    if(request.isForMainFrame()&&trusted(request.getUrl())){view.post(new Runnable(){public void run(){waitForConnection();}});}
   }
   @Override public boolean shouldOverrideUrlLoading(WebView view,String url){Uri u=Uri.parse(url);return command(u)||!trusted(u);}
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public void onPermissionRequest(final PermissionRequest request){
    runOnUiThread(new Runnable(){ public void run(){
     if(!trusted(request.getOrigin())||!Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)){request.deny();return;}
     if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED){request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});}
     else {if(pending!=null)pending.deny();pending=request;requestPermissions(new String[]{Manifest.permission.CAMERA},100);}
    }});
   }
   @Override public void onPermissionRequestCanceled(PermissionRequest request){if(pending==request)pending=null;}
  });
  open(getIntent());
 }
 private void open(Intent intent){
  String url=intent.getStringExtra("url");
  if(url==null)url=getPreferences(MODE_PRIVATE).getString("url",null);
  if(url!=null){Uri uri=Uri.parse(url);String token=uri.getQueryParameter("token");
   if(trusted(uri)&&token!=null&&token.matches("[a-f0-9]{64}")){
    String safe="http://127.0.0.1:17839/?mode=phone&token="+token;
    getPreferences(MODE_PRIVATE).edit().putString("url",safe).apply();retries.removeCallbacks(retry);connectionUrl=safe;waiting=false;web.loadUrl(safe);return;
   }
  }
  web.loadData(german()?"<body style='background:#0d1220;color:white;font-family:sans-serif;padding:24px'><h1>RedmiDesk</h1><p>Handy per USB verbinden und am PC RedmiDesk starten. Der PC richtet die Verbindung ein.</p><a style='color:#9edbff' href='redmidesk://rotate'>Bildschirm drehen</a></body>":"<body style='background:#0d1220;color:white;font-family:sans-serif;padding:24px'><h1>RedmiDesk</h1><p>Connect the phone via USB and start RedmiDesk on the PC. The PC sets up the connection.</p><a style='color:#9edbff' href='redmidesk://rotate'>Rotate display</a></body>","text/html","UTF-8");
 }
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);open(intent);}
 @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
  super.onRequestPermissionsResult(code,permissions,results);
  if(code==100&&pending!=null){if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)pending.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});else pending.deny();pending=null;}
 }
 @Override protected void onResume(){super.onResume();visible=true;if(waiting){retries.removeCallbacks(retry);retries.postDelayed(retry,350);}}
 @Override protected void onPause(){visible=false;retries.removeCallbacks(retry);if(web!=null)web.evaluateJavascript("if(typeof stopCamera==='function')stopCamera()",null);super.onPause();}
 @Override protected void onDestroy(){visible=false;retries.removeCallbacksAndMessages(null);if(pending!=null)pending.deny();if(web!=null){web.loadUrl("about:blank");web.destroy();}super.onDestroy();}
}
