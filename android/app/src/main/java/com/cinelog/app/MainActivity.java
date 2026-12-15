package com.cinelog.app;

import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String RUNTIME_PREFS = "cinelog_runtime";
    private static final String WEB_ASSETS_VERSION = "web_assets_version";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() == null || getBridge().getWebView() == null) return;

        WebView webView = getBridge().getWebView();
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            webView.getSettings().setOffscreenPreRaster(true);
        }

        SharedPreferences preferences = getSharedPreferences(RUNTIME_PREFS, MODE_PRIVATE);
        int currentAssetsVersion;
        try {
            currentAssetsVersion = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        } catch (android.content.pm.PackageManager.NameNotFoundException exception) {
            return;
        }
        if (preferences.getInt(WEB_ASSETS_VERSION, -1) == currentAssetsVersion) return;

        preferences.edit().putInt(WEB_ASSETS_VERSION, currentAssetsVersion).apply();
        webView.post(() -> {
            webView.clearCache(true);
            getBridge().reload();
        });
    }
}
