// Go Live from the phone camera with the scoreboard on the video (same native screen as the old app).
const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withAppBuildGradle, withDangerousMod, withMainApplication, withProjectBuildGradle, AndroidConfig } = require("expo/config-plugins");

module.exports = function withInningsLive(config) {
  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const dest = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/java/com/codewithrizi/innings");
      fs.mkdirSync(dest, { recursive: true });
      for (const f of ["LiveActivity.java", "LiveModule.java", "LivePackage.java"]) fs.copyFileSync(path.join(__dirname, "android", f), path.join(dest, f));
      return cfg;
    },
  ]);
  config = withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("RootEncoder")) cfg.modResults.contents = cfg.modResults.contents.replace(/dependencies\s*\{/, 'dependencies {\n    implementation "com.github.pedroSG94.RootEncoder:library:2.8.1"');
    return cfg;
  });
  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("jitpack.io")) cfg.modResults.contents = cfg.modResults.contents.replace(/allprojects\s*\{\s*repositories\s*\{/, "allprojects {\n  repositories {\n    maven { url 'https://jitpack.io' }");
    return cfg;
  });
  config = withMainApplication(config, (cfg) => {
    let s = cfg.modResults.contents;
    if (!s.includes("LivePackage()")) {
      if (s.includes("// add(MyReactNativePackage())")) s = s.replace("// add(MyReactNativePackage())", "add(LivePackage())");
      else s = s.replace(/PackageList\(this\)\.packages\.apply\s*\{/, "PackageList(this).packages.apply {\n              add(LivePackage())");
    }
    cfg.modResults.contents = s;
    return cfg;
  });
  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.activity = app.activity ?? [];
    if (!app.activity.some((a) => a.$["android:name"] === ".LiveActivity")) {
      app.activity.push({ $: { "android:name": ".LiveActivity", "android:exported": "false", "android:configChanges": "orientation|keyboardHidden|screenSize|smallestScreenSize|screenLayout", "android:theme": "@style/Theme.AppCompat.NoActionBar" } });
    }
    return cfg;
  });
  return config;
};
