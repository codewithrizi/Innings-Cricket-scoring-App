package com.codewithrizi.innings;

import android.graphics.drawable.ColorDrawable;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // In-app live streaming (camera → YouTube / Facebook with the scoreboard on top)
        registerPlugin(LivePlugin.class);
        super.onCreate(savedInstanceState);
        // Draw behind the status and navigation bars on every Android version (Android 15+ does this anyway);
        // Capacitor passes the bar sizes to the page, which keeps its content clear of them.
        //
        // Must run AFTER super.onCreate: EdgeToEdge.enable() creates the window's decor view, and before
        // super.onCreate the activity still has the launch theme, whose android:background is the splash
        // image. The decor kept that image as its background, so any strip the WebView didn't cover
        // showed the splash stretched across the top of every screen. super.onCreate switches to
        // AppTheme.NoActionBar first.
        try {
            EdgeToEdge.enable(this);
        } catch (Throwable ignored) {
            // older system: keep the normal layout
        }
        try {
            // Belt and braces: whatever shows behind the WebView is the app's green, never the splash bitmap.
            int green = ContextCompat.getColor(this, R.color.innings_green);
            getWindow().setBackgroundDrawable(new ColorDrawable(green));
            getWindow().getDecorView().setBackgroundColor(green);
        } catch (Throwable ignored) {
            // keep the default background
        }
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
