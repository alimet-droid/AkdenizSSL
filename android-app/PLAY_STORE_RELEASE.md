# FortiQuick — Google Play Store Yayınlama Rehberi

Bu proje Google Play Console gereksinimlerine (Android 15 / `targetSdk 35`, R8 küçültme, uyarlanabilir simge, güvenli TLS sertifika sabitleme ve `QUERY_ALL_PACKAGES` olmadan paket sorgulama) göre hazırlanmıştır.

## 1. İmzalama Anahtarı (Upload Keystore) Oluşturma

Bilgisayarınızda JDK kurulu bir terminalde şu komutu çalıştırın (dosyayı güvenli bir yerde saklayın ve asla Git'e yüklemeyin):

```bash
keytool -genkeypair -v \
  -keystore fortiquick-upload.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias fortiquick
```

Ardından keystore dosyasını tek satır Base64'e çevirin:

```bash
# macOS / Linux
base64 -w 0 fortiquick-upload.jks > keystore.b64
# (macOS için -w 0 yerine sadece: base64 -i fortiquick-upload.jks | tr -d '\n')
```

## 2. GitHub Actions ile Otomatik İmzalı AAB + APK Derleme

GitHub deponuzda **Settings → Secrets and variables → Actions → New repository secret** bölümüne şu 4 sırrı ekleyin:

- `PLAY_KEYSTORE_BASE64`: Base64'e çevrilmiş `fortiquick-upload.jks` içeriği
- `PLAY_KEYSTORE_PASSWORD`: Keystore parolası
- `PLAY_KEY_ALIAS`: `fortiquick` (veya seçtiğiniz alias)
- `PLAY_KEY_PASSWORD`: Anahtar parolası

Ardından **Actions → Build Play Store AAB & Android APK → Run workflow** adımını çalıştırın (isterseniz `application_id` alanını kendi benzersiz paket adınızla, örn. `tr.org.kurum.fortiquick`, değiştirebilirsiniz).

Çıktılar:
- `FortiQuick-playstore-release.aab` → **Google Play Console'a yüklenecek dosya**
- `FortiQuick-release.apk` → Doğrudan Android telefon/tablete kurulabilir imzalı APK
- `proguard-mapping.txt` → Play Console çökme (crash) çözümleme haritası

## 3. Yerel Bilgisayarda (Android Studio / Gradle) Derleme

```bash
npm install
npm run build
rm -rf android-app/app/src/main/assets && mkdir -p android-app/app/src/main/assets
cp -r dist/* android-app/app/src/main/assets/

cd android-app
# keystore.properties oluşturup storeFile, storePassword, keyAlias, keyPassword ekleyin
./gradlew bundleRelease assembleRelease -PversionCode=1 -PversionName=1.0.0
```

## 4. Google Play Console Beyan Kontrol Listesi

- **VpnService Beyanı (App Content → App permissions / VpnService):** Uygulamanın temel işlevinin kullanıcı tarafından yapılandırılan kurumsal Fortinet SSL VPN sunucularına güvenli tünel açmak olduğunu ve üçüncü taraflara veri satmadığını/iletmediğini belirtin.
- **Foreground Service (`specialUse`):** Aktif VPN tüneli ve isteğe bağlı uygulama bazlı otomatik VPN başlatıcı için bildirim çubuğunda sürekli görünür servis kullanıldığını açıklayın.
- **Gizlilik Politikası:** Parolaların yalnızca cihaz içindeki Android Keystore (AES-256-GCM) ile şifrelenerek saklandığını ve sunucuya gönderilmediğini belirten gizlilik politikası bağlantısı ekleyin.
