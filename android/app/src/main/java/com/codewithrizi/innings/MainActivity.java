package com.codewithrizi.innings;

import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // In-app live streaming (camera → YouTube / Facebook with the scoreboard on top)
        registerPlugin(LivePlugin.class);
        super.onCreate(savedInstanceState);
        try {
            // Opens saved pages when there's no internet (see OfflineWebViewClient)
            bridge.setWebViewClient(new OfflineWebViewClient(bridge));
            WebView wv = bridge.getWebView();
            WebSettings s = wv.getSettings();
            // App layout stays the same whatever the phone's font size setting is
            s.setTextZoom(100);
            // No browser-style edge glow when scrolling past the end
            wv.setOverScrollMode(View.OVER_SCROLL_NEVER);
        } catch (Throwable ignored) {
            // keep the plain app if anything here isn't supported on this phone
        }
    }
}
