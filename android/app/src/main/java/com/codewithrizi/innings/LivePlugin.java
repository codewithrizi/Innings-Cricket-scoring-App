package com.codewithrizi.innings;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS: InningsLive.start({ rtmpUrl, overlayUrl, quality }) opens the camera screen. */
@CapacitorPlugin(name = "InningsLive")
public class LivePlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        String rtmp = call.getString("rtmpUrl", "");
        boolean recordOnly = Boolean.TRUE.equals(call.getBoolean("recordOnly", false));
        if (!recordOnly && (rtmp == null || !(rtmp.startsWith("rtmp://") || rtmp.startsWith("rtmps://")))) {
            call.reject("Stream URL must start with rtmp:// or rtmps://");
            return;
        }
        Intent i = new Intent(getContext(), LiveActivity.class);
        i.putExtra("rtmpUrl", rtmp);
        i.putExtra("overlayUrl", call.getString("overlayUrl", ""));
        i.putExtra("quality", call.getString("quality", "720"));
        i.putExtra("recordOnly", recordOnly);
        getActivity().startActivity(i);
        JSObject ret = new JSObject();
        ret.put("opened", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("available", true);
        call.resolve(ret);
    }
}
