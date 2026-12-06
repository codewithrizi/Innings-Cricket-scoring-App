package com.codewithrizi.innings;

import android.app.Activity;
import android.content.Intent;
import androidx.annotation.NonNull;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;

/** JS: NativeModules.InningsLive.start({ rtmpUrl, overlayUrl, quality, recordOnly }) opens the camera screen. */
public class LiveModule extends ReactContextBaseJavaModule {
    LiveModule(ReactApplicationContext ctx) {
        super(ctx);
    }

    @NonNull
    @Override
    public String getName() {
        return "InningsLive";
    }

    @ReactMethod
    public void start(ReadableMap o, Promise p) {
        String rtmp = o.hasKey("rtmpUrl") ? o.getString("rtmpUrl") : "";
        boolean recordOnly = o.hasKey("recordOnly") && o.getBoolean("recordOnly");
        if (!recordOnly && (rtmp == null || !(rtmp.startsWith("rtmp://") || rtmp.startsWith("rtmps://")))) {
            p.reject("bad_url", "Stream URL must start with rtmp:// or rtmps://");
            return;
        }
        Activity a = getCurrentActivity();
        if (a == null) {
            p.reject("no_activity", "App is not in front");
            return;
        }
        Intent i = new Intent(a, LiveActivity.class);
        i.putExtra("rtmpUrl", rtmp);
        i.putExtra("overlayUrl", o.hasKey("overlayUrl") ? o.getString("overlayUrl") : "");
        i.putExtra("quality", o.hasKey("quality") ? o.getString("quality") : "720");
        i.putExtra("recordOnly", recordOnly);
        a.startActivity(i);
        p.resolve(true);
    }
}
