#!/usr/bin/env python3
"""
Re-applies Innings' Android customisations on top of a freshly generated
Capacitor project (`npx cap add android`). Idempotent — safe to run twice.

  python3 scripts/patch-android.py
"""
import os, re, shutil
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, "android")
APP = os.path.join(A, "app")
RES = os.path.join(APP, "src", "main", "res")
BR = os.path.join(ROOT, "assets", "branding")
ADMOB_APP_ID = os.environ.get("ADMOB_APP_ID", "ca-app-pub-3849983574472084~6047054006")


def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()


def write(p, s):
    with open(p, "w", encoding="utf-8") as f:
        f.write(s)


# ── Icons: adaptive (foreground/background/monochrome) + legacy + round ──
fg = Image.open(os.path.join(BR, "adaptive-foreground-432.png")).convert("RGBA")
bg = Image.open(os.path.join(BR, "adaptive-background-432.png")).convert("RGBA")
mono = Image.open(os.path.join(BR, "adaptive-monochrome-432.png")).convert("RGBA")
full = bg.copy(); full.alpha_composite(fg)
for d, f in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    folder = os.path.join(RES, f"mipmap-{d}")
    os.makedirs(folder, exist_ok=True)
    n108 = int(108 * f)
    fg.resize((n108, n108), Image.LANCZOS).save(os.path.join(folder, "ic_launcher_foreground.png"))
    bg.resize((n108, n108), Image.LANCZOS).save(os.path.join(folder, "ic_launcher_background.png"))
    mono.resize((n108, n108), Image.LANCZOS).save(os.path.join(folder, "ic_launcher_monochrome.png"))
    n48 = int(48 * f)
    # legacy icon: crop the 108dp canvas to its central 72dp, like launchers do
    legacy = full.crop((int(432 * 18 / 108), int(432 * 18 / 108), int(432 * 90 / 108), int(432 * 90 / 108))).resize((n48, n48), Image.LANCZOS)
    legacy.convert("RGB").save(os.path.join(folder, "ic_launcher.png"))
    rnd = legacy.copy()
    m = Image.new("L", (n48, n48), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(m).ellipse((0, 0, n48 - 1, n48 - 1), fill=255)
    rnd.putalpha(m)
    rnd.save(os.path.join(folder, "ic_launcher_round.png"))

anydpi = os.path.join(RES, "mipmap-anydpi-v26")
os.makedirs(anydpi, exist_ok=True)
adaptive = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
"""
write(os.path.join(anydpi, "ic_launcher.xml"), adaptive)
write(os.path.join(anydpi, "ic_launcher_round.xml"), adaptive)
bgxml = os.path.join(RES, "values", "ic_launcher_background.xml")
if os.path.exists(bgxml):
    write(bgxml, re.sub(r"#[0-9A-Fa-f]{6}", "#0E1E33", read(bgxml)))

# ── Splash: icon centred on navy ──
logo = Image.open(os.path.join(ROOT, "public", "logo.png")).convert("RGBA")
for root, _, files in os.walk(RES):
    for name in files:
        if name == "splash.png":
            p = os.path.join(root, name)
            w, h = Image.open(p).size
            canvas = Image.new("RGB", (w, h), (0, 106, 78))  # Royal green, the default theme
            s = int(min(w, h) * 0.28)
            lg = logo.resize((s, s), Image.LANCZOS)
            canvas.paste(lg, ((w - s) // 2, (h - s) // 2), lg)
            canvas.save(p)

# ── strings.xml: AdMob app id ──
strings = os.path.join(RES, "values", "strings.xml")
s = read(strings)
if "admob_app_id" not in s:
    s = s.replace("</resources>", f'    <string name="admob_app_id">{ADMOB_APP_ID}</string>\n</resources>')
else:
    s = re.sub(r'(<string name="admob_app_id">)[^<]*(</string>)', rf"\g<1>{ADMOB_APP_ID}\g<2>", s)
write(strings, s)

# ── AndroidManifest: AdMob meta-data + permissions ──
man = os.path.join(APP, "src", "main", "AndroidManifest.xml")
s = read(man)
if "com.google.android.gms.ads.APPLICATION_ID" not in s:
    s = s.replace(
        "        <provider",
        """        <!-- Google AdMob application ID -->
        <meta-data
            android:name="com.google.android.gms.ads.APPLICATION_ID"
            android:value="@string/admob_app_id" />

        <provider""",
        1,
    )
for perm in ["android.permission.ACCESS_NETWORK_STATE", "android.permission.VIBRATE", "com.google.android.gms.permission.AD_ID"]:
    if perm not in s:
        s = s.replace('<uses-permission android:name="android.permission.INTERNET" />', f'<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="{perm}" />')
write(man, s)

# ── Deep link for Google sign-in (innings://auth) ──
if 'android:scheme="innings"' not in s:
    s = s.replace(
        """                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
""",
        """                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Google sign-in returns here from the Chrome tab -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="innings" android:host="auth" />
            </intent-filter>
""",
        1,
    )
write(man, s)

# ── App Links: Innings URLs open in the app ──
s = read(man)
if 'android:autoVerify' not in s:
    s = s.replace(
        """                <data android:scheme="innings" android:host="auth" />
            </intent-filter>
""",
        """                <data android:scheme="innings" android:host="auth" />
            </intent-filter>

            <!-- Innings links open in the app (verified via /.well-known/assetlinks.json) -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="innings.codewithrizi.online" />
                <data android:pathPrefix="/claim-team/" />
                <data android:pathPrefix="/join-player/" />
                <data android:pathPrefix="/join-squad/" />
                <data android:pathPrefix="/match/" />
                <data android:pathPrefix="/matches" />
                <data android:pathPrefix="/clubs/" />
                <data android:pathPrefix="/leagues/" />
                <data android:pathPrefix="/teams/" />
                <data android:pathPrefix="/players/" />
                <data android:pathPrefix="/squads/" />
                <data android:pathPrefix="/get-app" />
            </intent-filter>

            <!-- Legacy host for invite links already shared from the old Vercel address.
                 Separate filter: on Android 11 and older one failing host fails them all. -->
            <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="innings-cricket-scoring-app.vercel.app" />
                <data android:pathPrefix="/claim-team/" />
                <data android:pathPrefix="/join-player/" />
                <data android:pathPrefix="/join-squad/" />
                <data android:pathPrefix="/match/" />
                <data android:pathPrefix="/matches" />
                <data android:pathPrefix="/clubs/" />
                <data android:pathPrefix="/leagues/" />
                <data android:pathPrefix="/teams/" />
                <data android:pathPrefix="/players/" />
                <data android:pathPrefix="/squads/" />
                <data android:pathPrefix="/get-app" />
            </intent-filter>
""",
        1,
    )
write(man, s)

# ── app/build.gradle: version from CI + signing configs ──
bg_path = os.path.join(APP, "build.gradle")
s = read(bg_path)
s = re.sub(r"versionCode \d+", 'versionCode((System.getenv("VERSION_CODE") ?: "1") as Integer)', s)
s = re.sub(r'versionName "[^"]*"', 'versionName(System.getenv("VERSION_NAME") ?: "1.0.0")', s)
if "signingConfigs" not in s:
    s = s.replace(
        "    buildTypes {",
        """    signingConfigs {
        // Test-only key committed to the repo so preview APKs keep the same signature
        // between builds (updates install over each other). NOT used for Play Store.
        preview {
            storeFile file("preview.keystore")
            storePassword "innings-preview"
            keyAlias "preview"
            keyPassword "innings-preview"
        }
        release {
            // Populated by .github/workflows/publish-release.yml from GitHub Secrets.
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ksPath != null && file(ksPath).exists()) {
                storeFile file(ksPath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {""",
        1,
    )
    s = re.sub(
        r"(        release \{\n)(            minifyEnabled false)",
        r'\1            // Store-signed when the release keystore is provided; otherwise signed with the preview key.\n            signingConfig System.getenv("ANDROID_KEYSTORE_PATH") != null ? signingConfigs.release : signingConfigs.preview\n\2',
        s,
        count=1,
    )
write(bg_path, s)
shutil.copyfile(os.path.join(BR, "preview.keystore"), os.path.join(APP, "preview.keystore"))
print("Android project patched.")
