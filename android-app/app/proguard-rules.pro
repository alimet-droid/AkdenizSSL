# Keep WebView @JavascriptInterface bridge methods intact under R8 minification
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep public class com.fortiquick.android.MainActivity$NativeVpnBridge {
    *;
}

# Keep Android entry points and VPN / Tile / Watcher services
-keep class com.fortiquick.android.MainActivity { *; }
-keep class com.fortiquick.android.SslVpnTunnelService { *; }
-keep class com.fortiquick.android.FortiQuickTileService { *; }
-keep class com.fortiquick.android.AppAutoVpnWatcherService { *; }
-keep class com.fortiquick.android.VpnConfigStore { *; }
-keep class com.fortiquick.android.LocalVpnProfile { *; }
