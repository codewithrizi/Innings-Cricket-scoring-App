package com.codewithrizi.innings;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Typeface;
import android.content.ContentValues;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.pedro.common.ConnectChecker;
import com.pedro.encoder.input.gl.render.filters.object.ImageObjectFilterRender;
import com.pedro.encoder.input.video.CameraHelper;
import com.pedro.encoder.utils.gl.TranslateTo;
import com.pedro.library.rtmp.RtmpCamera2;
import com.pedro.library.view.OpenGlView;

/**
 * Full-screen camera that streams to YouTube / Facebook (RTMP) with the Innings scoreboard
 * burned into the video. The scoreboard is the same overlay page used in Larix/OBS, drawn
 * by a hidden WebView into a bitmap about twice a second.
 */
public class LiveActivity extends AppCompatActivity implements ConnectChecker {
    private static final int REQ = 41;
    private OpenGlView glView;
    private RtmpCamera2 camera;
    private WebView overlay;
    private ImageObjectFilterRender overlayFilter;
    private TextView status, goBtn, micBtn, recBtn;
    private boolean recordOnly = false;
    private File recFile;
    private long recSince = 0;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private String rtmpUrl;
    private int width = 1280, height = 720, bitrate = 2500 * 1024;
    private boolean wantLive = false;
    private int retries = 0;
    private long liveSince = 0;
    private Bitmap frame;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Phones stream sideways; tablets and foldables may stay in any position
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // Full screen camera view: hide the bars (swipe to show them briefly)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.hide(WindowInsetsCompat.Type.systemBars());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        rtmpUrl = getIntent().getStringExtra("rtmpUrl");
        recordOnly = getIntent().getBooleanExtra("recordOnly", false);
        if ("480".equals(getIntent().getStringExtra("quality"))) {
            width = 854;
            height = 480;
            bitrate = 1200 * 1024;
        } else if ("1080".equals(getIntent().getStringExtra("quality"))) {
            width = 1920;
            height = 1080;
            bitrate = 4500 * 1024;
        }
        buildUi();
        if (hasPerms()) startCamera();
        else ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO}, REQ);
    }

    // ── UI ────────────────────────────────────────────────────────────────────
    @SuppressLint("SetJavaScriptEnabled")
    private void buildUi() {
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        // Overlay page, kept behind the camera view (only drawn into bitmaps)
        overlay = new WebView(this);
        overlay.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
        overlay.setBackgroundColor(Color.TRANSPARENT);
        WebSettings ws = overlay.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setUserAgentString(ws.getUserAgentString() + " InningsApp InningsLive");
        overlay.setWebViewClient(new WebViewClient());
        root.addView(overlay, new FrameLayout.LayoutParams(width, height));
        String ov = getIntent().getStringExtra("overlayUrl");
        if (ov != null && ov.startsWith("https://")) overlay.loadUrl(ov);

        glView = new OpenGlView(this);
        root.addView(glView, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        status = chip("Ready", 0xCC000000);
        FrameLayout.LayoutParams sp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.START);
        sp.setMargins(dp(16), dp(16), 0, 0);
        root.addView(status, sp);

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.VERTICAL);
        bar.setGravity(Gravity.CENTER);
        goBtn = button("GO LIVE", 0xFFE0384F);
        recBtn = button("● REC", 0xCC000000);
        micBtn = button("MIC ON", 0xCC000000);
        TextView flip = button("FLIP", 0xCC000000);
        TextView close = button("CLOSE", 0xCC000000);
        if (recordOnly) goBtn.setVisibility(View.GONE);
        for (TextView b : new TextView[]{goBtn, recBtn, micBtn, flip, close}) {
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(110), dp(46));
            lp.setMargins(0, dp(6), 0, dp(6));
            bar.addView(b, lp);
        }
        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.END | Gravity.CENTER_VERTICAL);
        bp.setMargins(0, 0, dp(16), 0);
        root.addView(bar, bp);

        goBtn.setOnClickListener(v -> toggleLive());
        recBtn.setOnClickListener(v -> toggleRecord());
        micBtn.setOnClickListener(v -> toggleMic());
        flip.setOnClickListener(v -> {
            try {
                if (camera != null) camera.switchCamera();
            } catch (Exception e) {
                toast("Can't switch camera");
            }
        });
        close.setOnClickListener(v -> finish());
        setContentView(root);
    }

    private TextView chip(String t, int bg) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(Color.WHITE);
        v.setTextSize(14);
        v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable g = new GradientDrawable();
        g.setColor(bg);
        g.setCornerRadius(dp(20));
        v.setBackground(g);
        return v;
    }

    private TextView button(String t, int bg) {
        TextView v = chip(t, bg);
        v.setGravity(Gravity.CENTER);
        return v;
    }

    private void setBg(TextView v, int color) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(20));
        v.setBackground(g);
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private void toast(String t) {
        Toast.makeText(this, t, Toast.LENGTH_SHORT).show();
    }

    // ── Camera + stream ───────────────────────────────────────────────────────
    private boolean hasPerms() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ && hasPerms()) startCamera();
        else if (requestCode == REQ) {
            toast("Camera and microphone are needed to go live");
            finish();
        }
    }

    private void startCamera() {
        camera = new RtmpCamera2(glView, this);
        glView.post(() -> {
            try {
                camera.startPreview(CameraHelper.Facing.BACK, width, height);
                overlayFilter = new ImageObjectFilterRender();
                camera.getGlInterface().setFilter(overlayFilter);
                ui.postDelayed(this::refreshOverlay, 1200);
            } catch (Exception e) {
                toast("Camera could not start");
            }
        });
    }

    /** Draw the overlay page into a bitmap and put it on the video. */
    private void refreshOverlay() {
        if (isFinishing() || overlay == null) return;
        try {
            if (overlay.getWidth() > 0 && overlayFilter != null) {
                if (frame == null) frame = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                frame.eraseColor(Color.TRANSPARENT);
                overlay.draw(new Canvas(frame));
                overlayFilter.setImage(frame.copy(Bitmap.Config.ARGB_8888, false));
                overlayFilter.setScale(100f, 100f);
                overlayFilter.setPosition(TranslateTo.CENTER);
            }
        } catch (Exception ignored) {
        }
        if (wantLive && liveSince > 0) {
            long s = (SystemClock.elapsedRealtime() - liveSince) / 1000;
            status.setText(String.format(Locale.US, "● LIVE  %02d:%02d%s", s / 60, s % 60, recSince > 0 ? "  · REC" : ""));
        } else if (recSince > 0) {
            long s = (SystemClock.elapsedRealtime() - recSince) / 1000;
            status.setText(String.format(Locale.US, "● REC  %02d:%02d", s / 60, s % 60));
        }
        ui.postDelayed(this::refreshOverlay, 500);
    }

    private void toggleLive() {
        if (camera == null) return;
        if (camera.isStreaming() || wantLive) {
            wantLive = false;
            if (camera.isStreaming()) camera.stopStream();
            liveSince = 0;
            goBtn.setText("GO LIVE");
            setBg(goBtn, 0xFFE0384F);
            status.setText("Stream ended");
            return;
        }
        if (!camera.isRecording() && !prepare()) return;
        wantLive = true;
        retries = 0;
        status.setText("Connecting…");
        goBtn.setText("STOP");
        setBg(goBtn, 0xCC000000);
        camera.startStream(rtmpUrl);
    }

    private boolean prepare() {
        boolean audio = camera.prepareAudio(128 * 1024, 44100, true);
        boolean video = camera.prepareVideo(width, height, 30, bitrate, CameraHelper.getCameraOrientation(this));
        if (!audio || !video) toast("This phone can't encode this quality. Try 480p.");
        return audio && video;
    }

    /** Record the camera + scoreboard to an MP4, then copy it to the Gallery (Movies/Innings). */
    private void toggleRecord() {
        if (camera == null) return;
        try {
            if (camera.isRecording()) {
                camera.stopRecord();
                recSince = 0;
                recBtn.setText("● REC");
                setBg(recBtn, 0xCC000000);
                if (!wantLive) status.setText("Saving video…");
                final File f = recFile;
                new Thread(() -> {
                    boolean ok = saveToGallery(f);
                    ui.post(() -> {
                        toast(ok ? "Saved to Gallery › Movies › Innings" : "Saved in the app folder");
                        if (!wantLive) status.setText(ok ? "Video saved" : "Ready");
                    });
                }).start();
                return;
            }
            if (!camera.isStreaming() && !prepare()) return;
            File dir = getExternalFilesDir(Environment.DIRECTORY_MOVIES);
            if (dir != null && !dir.exists()) dir.mkdirs();
            recFile = new File(dir, "Innings-" + new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date()) + ".mp4");
            camera.startRecord(recFile.getAbsolutePath());
            recSince = SystemClock.elapsedRealtime();
            recBtn.setText("■ STOP REC");
            setBg(recBtn, 0xFFE0384F);
        } catch (Exception e) {
            toast("Recording couldn't start");
        }
    }

    private boolean saveToGallery(File f) {
        if (f == null || !f.exists() || f.length() == 0) return false;
        if (Build.VERSION.SDK_INT < 29) return false; // stays in the app's Movies folder
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Video.Media.DISPLAY_NAME, f.getName());
            v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
            v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Innings");
            v.put(MediaStore.Video.Media.IS_PENDING, 1);
            Uri uri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return false;
            try (InputStream in = new FileInputStream(f); OutputStream out = getContentResolver().openOutputStream(uri)) {
                if (out == null) return false;
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            v.clear();
            v.put(MediaStore.Video.Media.IS_PENDING, 0);
            getContentResolver().update(uri, v, null, null);
            //noinspection ResultOfMethodCallIgnored
            f.delete();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void toggleMic() {
        if (camera == null) return;
        if (camera.isAudioMuted()) {
            camera.enableAudio();
            micBtn.setText("MIC ON");
        } else {
            camera.disableAudio();
            micBtn.setText("MIC OFF");
        }
    }

    // ── ConnectChecker ────────────────────────────────────────────────────────
    public void onConnectionStarted(@NonNull String url) {
    }

    public void onConnectionSuccess() {
        ui.post(() -> {
            retries = 0;
            if (liveSince == 0) liveSince = SystemClock.elapsedRealtime();
            status.setText("● LIVE");
            setBg(status, 0xFFE0384F);
        });
    }

    public void onConnectionFailed(@NonNull String reason) {
        ui.post(() -> {
            if (camera != null && camera.isStreaming()) camera.stopStream();
            if (wantLive && retries < 10) {
                retries++;
                status.setText("Reconnecting… (" + retries + ")");
                setBg(status, 0xCC000000);
                ui.postDelayed(() -> {
                    if (wantLive && camera != null && !camera.isStreaming()) {
                        if (camera.isRecording() || prepare()) camera.startStream(rtmpUrl);
                    }
                }, 3000);
            } else {
                wantLive = false;
                liveSince = 0;
                goBtn.setText("GO LIVE");
                setBg(goBtn, 0xFFE0384F);
                status.setText("Couldn't connect: check the stream key");
            }
        });
    }

    public void onNewBitrate(long bitrate) {
    }

    public void onDisconnect() {
        ui.post(() -> {
            if (!wantLive) {
                status.setText("Stream ended");
                setBg(status, 0xCC000000);
            }
        });
    }

    public void onAuthError() {
        ui.post(() -> {
            wantLive = false;
            status.setText("Stream key not accepted");
        });
    }

    public void onAuthSuccess() {
    }

    @Override
    protected void onDestroy() {
        wantLive = false;
        ui.removeCallbacksAndMessages(null);
        try {
            if (camera != null) {
                if (camera.isRecording()) {
                    camera.stopRecord();
                    final File f = recFile;
                    new Thread(() -> saveToGallery(f)).start();
                }
                if (camera.isStreaming()) camera.stopStream();
                if (camera.isOnPreview()) camera.stopPreview();
            }
        } catch (Exception ignored) {
        }
        if (overlay != null) overlay.destroy();
        super.onDestroy();
    }
}
