package com.codewithrizi.innings;

import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // In-app live streaming (camera → YouTube / Facebook with the scoreboard on top)
        registerPlugin(LivePlugin.class);
        // Draw behind the status and navigation bars on every Android version (Android 15+ does this anyway);
        // Capacitor passes the bar sizes to the page, which keeps its content clear of them.
        try {
            EdgeToEdge.enable(this);
        } catch (Throwable ignored) {
            // older system: keep the normal layout
        }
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
