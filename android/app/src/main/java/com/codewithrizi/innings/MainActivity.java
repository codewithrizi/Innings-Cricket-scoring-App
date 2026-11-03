package com.codewithrizi.innings;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // In-app live streaming (camera → YouTube / Facebook with the scoreboard on top)
        registerPlugin(LivePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
