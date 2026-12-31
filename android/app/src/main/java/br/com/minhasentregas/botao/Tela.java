package br.com.minhasentregas.botao;

import android.Manifest;
import android.app.Activity;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.projection.*;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.webkit.*;
import android.widget.Toast;

/** Tela do aplicativo: entrar na conta e ligar o botão. */
public class Tela extends Activity {
  static final int FOTO = 7;
  private WebView w;
  private boolean querLigar;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    w = Pagina.criar(this, new Object() {
      @JavascriptInterface public void ligar() { runOnUiThread(Tela.this::ligar); }
      @JavascriptInterface public void desligar() { runOnUiThread(() -> stopService(new Intent(Tela.this, Botao.class))); }
      @JavascriptInterface public void pronto(boolean fundo) { }
      @JavascriptInterface public void aviso(String t, String tipo) { }
    }, false, null);
    setContentView(w);
    if (getIntent().getBooleanExtra("ligar", false)) ligar();
  }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getBooleanExtra("ligar", false)) ligar(); }

  private void ligar() {
    if (!Settings.canDrawOverlays(this)) {
      querLigar = true;
      Toast.makeText(this, "Ache “Botão de corridas” na lista e permita aparecer por cima.", Toast.LENGTH_LONG).show();
      startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
      return;
    }
    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1); return; }
    pedeTela();
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { pedeTela(); }
  private void pedeTela() {
    MediaProjectionManager m = getSystemService(MediaProjectionManager.class);
    startActivityForResult(Build.VERSION.SDK_INT >= 34 ? m.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : m.createScreenCaptureIntent(), FOTO);
  }
  @Override protected void onResume() { super.onResume(); w.onResume(); if (querLigar && Settings.canDrawOverlays(this)) { querLigar = false; ligar(); } }
  @Override protected void onActivityResult(int c, int r, Intent d) {
    super.onActivityResult(c, r, d);
    if (c != FOTO) return;
    if (r != RESULT_OK || d == null) { Toast.makeText(this, "Sem essa permissão o botão não consegue ler a tela.", Toast.LENGTH_LONG).show(); return; }
    startForegroundService(new Intent(this, Botao.class).putExtra("r", r).putExtra("d", d));
    moveTaskToBack(true);
  }
  @Override public void onBackPressed() { moveTaskToBack(true); }
  @Override protected void onDestroy() { w.destroy(); super.onDestroy(); }
}
