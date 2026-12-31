package br.com.minhasentregas.botao;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.*;
import android.media.*;
import android.media.projection.*;
import android.os.*;
import android.util.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import org.json.*;

/** O botão por cima de tudo. Só olha a tela quando a pessoa toca; não clica em nada e não guarda a foto. */
public class Botao extends Service {
  private static final String CANAL = "botao";
  private final Handler h = new Handler(Looper.getMainLooper());
  private WindowManager wm;
  private TextView bola, faixa;
  private WindowManager.LayoutParams pb;
  private MediaProjection proj;
  private VirtualDisplay tela;
  private ImageReader leitor;
  private WebView w;
  private boolean pronta, ocupado, vivo;
  private int lw, lh;
  private final TextRecognizer rec = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
  private final Runnable some = () -> faixa.setVisibility(View.GONE);

  @Override public IBinder onBind(Intent i) { return null; }

  @Override public int onStartCommand(Intent i, int f, int id) {
    if (i == null) { stopSelf(); return START_NOT_STICKY; }
    if ("parar".equals(i.getAction())) { stopSelf(); return START_NOT_STICKY; }
    NotificationManager nm = getSystemService(NotificationManager.class);
    nm.createNotificationChannel(new NotificationChannel(CANAL, "Botão ligado", NotificationManager.IMPORTANCE_LOW));
    PendingIntent abre = PendingIntent.getActivity(this, 0, new Intent(this, Tela.class), PendingIntent.FLAG_IMMUTABLE);
    PendingIntent para = PendingIntent.getService(this, 1, new Intent(this, Botao.class).setAction("parar"), PendingIntent.FLAG_IMMUTABLE);
    Notification n = new Notification.Builder(this, CANAL).setSmallIcon(android.R.drawable.ic_menu_camera).setContentTitle("Botão de corridas ligado").setContentText("Só lê a tela quando você toca nele.").setContentIntent(abre).addAction(new Notification.Action.Builder(null, "Desligar", para).build()).setOngoing(true).build();
    startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
    Intent d = Build.VERSION.SDK_INT >= 33 ? i.getParcelableExtra("d", Intent.class) : (Intent) i.getParcelableExtra("d");
    if (d == null) { stopSelf(); return START_NOT_STICKY; }
    soltaTela();
    proj = getSystemService(MediaProjectionManager.class).getMediaProjection(i.getIntExtra("r", 0), d);
    if (proj == null) { stopSelf(); return START_NOT_STICKY; }
    final MediaProjection esta = proj;
    proj.registerCallback(new MediaProjection.Callback() {
      /* o Android encerra a leitura quando a tela é bloqueada: o botão fica cinza e pede de novo no toque */
      @Override public void onStop() { Log.i(CANAL, "projecao parou"); if (proj == esta) { proj = null; soltaTela(); pinta(); } }
    }, h);
    if (!vivo) { vivo = true; monta(); /* abre o leitor já, para o primeiro toque ser rápido */ rec.process(InputImage.fromBitmap(Bitmap.createBitmap(64, 64, Bitmap.Config.ARGB_8888), 0)); }
    pinta();
    return START_NOT_STICKY;
  }

  private int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }
  private void pinta() { if (bola == null) return; GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(proj == null ? 0xFF6B7683 : 0xFFFFC400); g.setStroke(dp(3), 0xFFFFFFFF); bola.setBackground(g); bola.setText(proj == null ? "ligar" : ocupado ? "…" : "ler"); }

  @SuppressLint("ClickableViewAccessibility")
  private void monta() {
    wm = getSystemService(WindowManager.class);
    w = Pagina.criar(this, new Object() {
      @JavascriptInterface public void aviso(String t, String tipo) { h.post(() -> { ocupado = false; mostra(t, tipo); }); }
      @JavascriptInterface public void pronto(boolean fundo) { }
      @JavascriptInterface public void ligar() { }
      @JavascriptInterface public void desligar() { }
    }, true, () -> pronta = true);

    bola = new TextView(this);
    bola.setGravity(Gravity.CENTER); bola.setTextColor(0xFF1A2230); bola.setTypeface(Typeface.DEFAULT_BOLD); bola.setTextSize(16); bola.setElevation(dp(6)); bola.setContentDescription("Ler a corrida desta tela");
    SharedPreferences sp = getSharedPreferences("botao", 0);
    int tipo = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, fl = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
    pb = new WindowManager.LayoutParams(dp(60), dp(60), tipo, fl, PixelFormat.TRANSLUCENT);
    pb.gravity = Gravity.TOP | Gravity.START; pb.x = sp.getInt("x", dp(8)); pb.y = sp.getInt("y", dp(260));
    wm.addView(bola, pb);

    faixa = new TextView(this);
    faixa.setTextColor(0xFFFFFFFF); faixa.setTextSize(17); faixa.setPadding(dp(16), dp(14), dp(16), dp(14)); faixa.setVisibility(View.GONE); faixa.setOnClickListener(v -> some.run());
    WindowManager.LayoutParams pf = new WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT, tipo, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL, PixelFormat.TRANSLUCENT);
    pf.gravity = Gravity.TOP; pf.y = dp(40);
    wm.addView(faixa, pf);

    final int mexe = ViewConfiguration.get(this).getScaledTouchSlop();
    bola.setOnTouchListener(new View.OnTouchListener() {
      float x0, y0; int bx, by; boolean arrasta;
      @Override public boolean onTouch(View v, MotionEvent e) {
        switch (e.getAction()) {
          case MotionEvent.ACTION_DOWN: x0 = e.getRawX(); y0 = e.getRawY(); bx = pb.x; by = pb.y; arrasta = false; return true;
          case MotionEvent.ACTION_MOVE:
            float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
            if (!arrasta && Math.hypot(dx, dy) < mexe) return true;
            arrasta = true; DisplayMetrics m = medida(); pb.x = Math.max(0, Math.min(m.widthPixels - pb.width, bx + (int) dx)); pb.y = Math.max(dp(24), Math.min(m.heightPixels - pb.height - dp(24), by + (int) dy)); wm.updateViewLayout(bola, pb); return true;
          case MotionEvent.ACTION_UP: if (arrasta) sp.edit().putInt("x", pb.x).putInt("y", pb.y).apply(); else toque(); return true;
        }
        return false;
      }
    });
  }
  @SuppressWarnings("deprecation")
  private DisplayMetrics medida() { DisplayMetrics m = new DisplayMetrics(); getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(m); return m; }

  private void toque() {
    Log.i(CANAL, "toque, ocupado=" + ocupado + " pronta=" + pronta + " projecao=" + (proj != null));
    if (ocupado) return;
    if (proj == null) { startActivity(new Intent(this, Tela.class).putExtra("ligar", true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return; }
    if (!pronta) { mostra("O botão ainda está abrindo. Toque de novo em alguns segundos.", "nao"); return; }
    ocupado = true; vibra(30);
    h.postDelayed(() -> { ocupado = false; pinta(); }, 15000);
    /* some por um instante para não sair na foto */
    bola.setVisibility(View.INVISIBLE); some.run();
    h.postDelayed(this::fotografa, 90);
  }

  private void soltaTela() { if (tela != null) { tela.release(); tela = null; } if (leitor != null) { leitor.close(); leitor = null; } if (proj != null) { MediaProjection p = proj; proj = null; p.stop(); } }

  @SuppressLint("WrongConstant")
  private void fotografa() {
    try {
      DisplayMetrics m = medida();
      if (leitor == null || lw != m.widthPixels || lh != m.heightPixels) {
        if (leitor != null) leitor.close();
        lw = m.widthPixels; lh = m.heightPixels; leitor = ImageReader.newInstance(lw, lh, PixelFormat.RGBA_8888, 2);
        if (tela != null) tela.resize(lw, lh, m.densityDpi);
      }
      final ImageReader este = leitor; final boolean[] foi = {false};
      este.setOnImageAvailableListener(r -> {
        Log.i(CANAL, "imagem"); Image im = r.acquireLatestImage(); if (im == null) return;
        if (foi[0]) { im.close(); return; }
        foi[0] = true;
        Bitmap b;
        try { Image.Plane p = im.getPlanes()[0]; ByteBuffer bf = p.getBuffer(); int larg = p.getRowStride() / p.getPixelStride(); b = Bitmap.createBitmap(larg, im.getHeight(), Bitmap.Config.ARGB_8888); b.copyPixelsFromBuffer(bf); if (larg != im.getWidth()) b = Bitmap.createBitmap(b, 0, 0, im.getWidth(), im.getHeight()); }
        finally { im.close(); }
        /* entre um toque e outro a tela não é lida, e a bateria agradece */
        if (tela != null) tela.setSurface(null);
        bola.setVisibility(View.VISIBLE); pinta(); le(b);
      }, h);
      if (tela == null) tela = proj.createVirtualDisplay("corrida", lw, lh, m.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, este.getSurface(), null, h);
      else tela.setSurface(este.getSurface());
      h.postDelayed(() -> { if (!foi[0]) { foi[0] = true; if (tela != null) tela.setSurface(null); falha(); } }, 3000);
    } catch (Exception e) { Log.w(CANAL, e); falha(); }
  }
  private void falha() { Log.w(CANAL, "falhou"); bola.setVisibility(View.VISIBLE); ocupado = false; mostra("Não consegui ler esta tela.", "nao"); }

  private void le(Bitmap b) {
    rec.process(InputImage.fromBitmap(b, 0)).addOnSuccessListener(t -> {
      try {
        float k = Math.min(1f, 720f / b.getWidth()); int nw = Math.round(b.getWidth() * k), nh = Math.round(b.getHeight() * k);
        JSONArray l = new JSONArray();
        for (Text.TextBlock bl : t.getTextBlocks()) for (Text.Line li : bl.getLines()) { Rect r = li.getBoundingBox(); if (r == null) continue; l.put(new JSONObject().put("t", li.getText()).put("x", r.left * k).put("y", r.top * k).put("x2", r.right * k).put("y2", r.bottom * k)); }
        Log.i(CANAL, "linhas lidas: " + l.length());
        ByteArrayOutputStream o = new ByteArrayOutputStream(); Bitmap.createScaledBitmap(b, nw, nh, true).compress(Bitmap.CompressFormat.JPEG, 88, o);
        JSONObject j = new JSONObject().put("w", nw).put("h", nh).put("linhas", l).put("foto", "data:image/jpeg;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP));
        w.evaluateJavascript("window.tela?window.tela(" + j + "):Botao.aviso('Sem internet para abrir o botão.','nao')", null);
      } catch (Exception e) { Log.w(CANAL, e); falha(); }
    }).addOnFailureListener(e -> { Log.w(CANAL, e); falha(); });
  }

  private void mostra(String t, String tipo) {
    Log.i(CANAL, "aviso " + tipo);
    if (faixa == null) return;
    pinta();
    boolean ok = "ok".equals(tipo);
    faixa.setText(t); faixa.setBackgroundColor(ok ? 0xF20B7A4B : 0xF21A2230); faixa.setVisibility(View.VISIBLE); h.removeCallbacks(some); h.postDelayed(some, ok ? 6000 : 4000);
    try { ToneGenerator g = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 90); g.startTone(ok ? ToneGenerator.TONE_PROP_BEEP : ToneGenerator.TONE_PROP_NACK, 180); h.postDelayed(g::release, 600); } catch (RuntimeException e) { Log.w(CANAL, e); }
    vibra(ok ? 80 : 200);
  }
  private void vibra(int ms) { Vibrator v = getSystemService(Vibrator.class); if (v != null) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE)); }

  @Override public void onDestroy() {
    h.removeCallbacksAndMessages(null); soltaTela(); rec.close();
    if (bola != null) wm.removeView(bola); if (faixa != null) wm.removeView(faixa); if (w != null) w.destroy();
    bola = null; faixa = null; super.onDestroy();
  }
}
