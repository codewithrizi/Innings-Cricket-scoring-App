package com.codewithrizi.innings;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.util.Log;

import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

/**
 * Keeps a copy of every app page the phone opens (the HTML, with Capacitor's bridge already in it).
 * With no internet, the saved copy is shown instead of an error, so the app opens and the
 * score screen keeps working. Online behaviour is unchanged: pages always come fresh from the server.
 * Any problem here falls back to Capacitor's normal handling.
 */
public class OfflineWebViewClient extends BridgeWebViewClient {
    private static final String TAG = "InningsOffline";
    private static final int MAX_PAGES = 150;
    private final Context ctx;
    private final String host;
    private final File dir;

    public OfflineWebViewClient(Bridge bridge) {
        super(bridge);
        this.ctx = bridge.getContext();
        String server = bridge.getServerUrl();
        String h = server != null ? Uri.parse(server).getHost() : null;
        // Screens bundled inside the app (served from "localhost") need no saved copies
        this.host = h == null || h.equalsIgnoreCase("localhost") ? null : h;
        int version = 0;
        try {
            android.content.pm.PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            version = android.os.Build.VERSION.SDK_INT >= 28 ? (int) pi.getLongVersionCode() : pi.versionCode;
        } catch (Exception ignored) {}
        File root = new File(ctx.getCacheDir(), "pages");
        // Saved pages carry this app version's bridge script, so each version keeps its own copies
        this.dir = new File(root, "v" + version);
        File[] old = root.listFiles();
        if (old != null) for (File f : old) if (!f.equals(dir)) deleteTree(f);
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        try {
            if (host == null || !isOurPage(request)) return super.shouldInterceptRequest(view, request);
            String key = key(request.getUrl());
            if (!online()) {
                // No internet: the saved copy of this page; if it was never opened, open the app on
                // its saved home page (or the last page used) instead of an error screen.
                WebResourceResponse saved = saved(key);
                if (saved == null) saved = saved(key(Uri.parse("https://" + host + "/")));
                if (saved == null) saved = newest();
                if (saved != null) return saved;
                return super.shouldInterceptRequest(view, request);
            }
            WebResourceResponse r = super.shouldInterceptRequest(view, request);
            if (r != null && r.getData() != null && r.getStatusCode() == 200) {
                return new WebResourceResponse(
                    r.getMimeType(),
                    r.getEncoding(),
                    r.getStatusCode(),
                    r.getReasonPhrase(),
                    r.getResponseHeaders(),
                    new SavingStream(r.getData(), new File(dir, key))
                );
            }
            if (r == null) {
                // Online but the server couldn't be reached (weak signal): use the saved copy if there is one
                WebResourceResponse saved = saved(key);
                if (saved == null) saved = saved(key(Uri.parse("https://" + host + "/")));
                if (saved != null) return saved;
            }
            return r;
        } catch (Throwable t) {
            Log.w(TAG, "falling back", t);
            return super.shouldInterceptRequest(view, request);
        }
    }

    /** A full page load (not a script, image, API call or in-app data fetch) on the Innings server. */
    private boolean isOurPage(WebResourceRequest req) {
        if (!"GET".equals(req.getMethod())) return false;
        Uri u = req.getUrl();
        if (u.getHost() == null || !u.getHost().equalsIgnoreCase(host)) return false;
        String path = u.getPath() == null ? "/" : u.getPath();
        if (path.startsWith("/api/") || path.startsWith("/_next/") || path.equals("/sw.js")) return false;
        if (u.getQueryParameter("_rsc") != null) return false;
        Map<String, String> h = req.getRequestHeaders();
        if (h == null) return false;
        boolean html = false;
        for (Map.Entry<String, String> e : h.entrySet()) {
            if (e.getKey().equalsIgnoreCase("RSC")) return false;
            if (e.getKey().equalsIgnoreCase("Accept") && e.getValue() != null && e.getValue().toLowerCase().contains("text/html")) html = true;
        }
        return html;
    }

    private boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            Network n = cm.getActiveNetwork();
            if (n == null) return false;
            NetworkCapabilities c = cm.getNetworkCapabilities(n);
            return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        } catch (Exception e) {
            return true; // can't tell: behave exactly as before
        }
    }

    private WebResourceResponse saved(String key) {
        File f = new File(dir, key);
        if (!f.isFile() || f.length() == 0) return null;
        try {
            //noinspection ResultOfMethodCallIgnored
            f.setLastModified(System.currentTimeMillis());
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers, new FileInputStream(f));
        } catch (IOException e) {
            return null;
        }
    }

    /** The most recently used saved page. */
    private WebResourceResponse newest() {
        File[] files = dir.listFiles((d, n) -> n.endsWith(".html"));
        if (files == null || files.length == 0) return null;
        File best = files[0];
        for (File f : files) if (f.lastModified() > best.lastModified()) best = f;
        return saved(best.getName());
    }

    private static String key(Uri u) {
        // path + query, without Next.js' cache-busting parameter
        Uri.Builder b = u.buildUpon().clearQuery().fragment(null);
        for (String name : u.getQueryParameterNames()) {
            if (name.equals("_rsc")) continue;
            for (String v : u.getQueryParameters(name)) b.appendQueryParameter(name, v);
        }
        String s = b.build().getEncodedPath() + "?" + (b.build().getEncodedQuery() == null ? "" : b.build().getEncodedQuery());
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            byte[] d = md.digest(s.getBytes("UTF-8"));
            StringBuilder sb = new StringBuilder();
            for (byte x : d) sb.append(String.format("%02x", x));
            return sb.toString() + ".html";
        } catch (Exception e) {
            return Integer.toHexString(s.hashCode()) + ".html";
        }
    }

    private void trim() {
        File[] files = dir.listFiles();
        if (files == null || files.length <= MAX_PAGES) return;
        Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
        for (int i = 0; i < files.length - MAX_PAGES; i++) //noinspection ResultOfMethodCallIgnored
            files[i].delete();
    }

    private static void deleteTree(File f) {
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    /** Passes the page to the WebView unchanged while writing a copy; the copy is kept only if the page arrived complete. */
    private class SavingStream extends FilterInputStream {
        private final File target;
        private final File tmp;
        private FileOutputStream out;
        private boolean done;

        SavingStream(InputStream in, File target) {
            super(in);
            this.target = target;
            this.tmp = new File(target.getPath() + ".tmp");
            try {
                out = new FileOutputStream(tmp);
            } catch (IOException e) {
                out = null;
            }
        }

        private void save(byte[] b, int off, int n) {
            if (out == null || n <= 0) return;
            try {
                out.write(b, off, n);
            } catch (IOException e) {
                drop();
            }
        }

        private void finish() {
            if (done) return;
            done = true;
            if (out == null) return;
            try {
                out.close();
                if (tmp.length() > 0 && tmp.renameTo(target)) trim();
                else //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
            } catch (IOException e) {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
            out = null;
        }

        private void drop() {
            try {
                if (out != null) out.close();
            } catch (IOException ignored) {}
            out = null;
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
        }

        @Override
        public int read() throws IOException {
            int c = super.read();
            if (c == -1) finish();
            else if (out != null) save(new byte[] { (byte) c }, 0, 1);
            return c;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            int n;
            try {
                n = super.read(b, off, len);
            } catch (IOException e) {
                drop();
                throw e;
            }
            if (n == -1) finish();
            else save(b, off, n);
            return n;
        }

        @Override
        public void close() throws IOException {
            if (!done) drop();
            super.close();
        }
    }
}
