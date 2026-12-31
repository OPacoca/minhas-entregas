package br.com.minhasentregas.botao;

import android.annotation.SuppressLint;
import android.content.Context;
import android.net.Uri;
import android.webkit.*;

/** A página do site que entende a leitura. Só abre o nosso endereço, para o resto não alcançar o botão. */
final class Pagina {
  static final String SITE = "https://opacoca.github.io/minhas-entregas/botao.html";
  @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
  static WebView criar(Context c, Object ponte, boolean fundo, Runnable abriu) {
    WebView w = new WebView(c);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    w.addJavascriptInterface(ponte, "Botao");
    w.setWebChromeClient(new WebChromeClient());
    w.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        return !("https".equals(u.getScheme()) && "opacoca.github.io".equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith("/minhas-entregas/"));
      }
      @Override public void onPageFinished(WebView v, String u) { if (abriu != null) abriu.run(); }
    });
    w.loadUrl(SITE + (fundo ? "?fundo=1" : ""));
    return w;
  }
}
