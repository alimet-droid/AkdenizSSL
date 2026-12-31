import React from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';

interface PrivacyPolicyViewProps {
  onBack?: () => void;
}

export const PRIVACY_CONTACT_EMAIL = 'draliunal@gmail.com';
export const PRIVACY_LAST_UPDATED = '31 Aralık 2026 / December 31, 2026';

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({ onBack }) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Uygulamaya Dön
        </button>
      )}

      <article className="rounded-3xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-8">
        <header className="border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="flex items-center gap-2.5 text-[#D92D20]">
            <ShieldCheck className="w-6 h-6 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-wider">FortiQuick — SSL VPN Yöneticisi</span>
          </div>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Gizlilik Politikası &amp; Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Son güncelleme / Last updated: {PRIVACY_LAST_UPDATED} · Paket / Package:{' '}
            <code className="font-mono">com.fortiquick.android</code>
          </p>
        </header>

        {/* Turkish Section */}
        <section className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            1. Türkçe Gizlilik Politikası
          </h2>

          <p>
            <strong>FortiQuick</strong>, kullanıcıların yalnızca kendi belirledikleri kurumsal veya kişisel Fortinet
            uyumlu SSL VPN sunucularına güvenli bağlantı kurmasını sağlayan bağımsız bir Android SSL VPN istemcisidir.
            Geliştirici tarafında herhangi bir merkezi VPN sunucusu, reklam ağı, üçüncü taraf takip aracı veya trafik
            kayıt sistemi bulunmaz.
          </p>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-xs">
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Cihaz İçi Şifreleme &amp; Sıfır Paylaşım</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              VPN profil ayarları (sunucu adresi, port, realm, kullanıcı adı, SHA-256 sertifika parmak izi, güvenilen
              Wi-Fi listesi ve bağlantı geçmişi) yalnızca cihazınızda yerel olarak saklanır. Parolayı kaydetmeyi
              seçerseniz parola Android Keystore (AES-256-GCM) ile donanım destekli olarak şifrelenir ve geliştiriciye
              veya üçüncü taraflara asla gönderilmez.
            </p>
          </div>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2">
            Android VpnService ve İzin Kullanımı
          </h3>
          <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
            <li>
              <strong>VpnService (BIND_VPN_SERVICE):</strong> Uygulamanın temel işlevidir. Yalnızca kullanıcının
              yapılandırdığı SSL VPN sunucusuyla cihaz arasında şifreli TLS tüneli kurmak için kullanılır. Ağ trafiği
              geliştirici tarafından izlenmez, kaydedilmez, satılmaz veya reklam amaçlı yönlendirilmez.
            </li>
            <li>
              <strong>Konum ve Wi-Fi Durumu (ACCESS_FINE_LOCATION / ACCESS_WIFI_STATE):</strong> Yalnızca isteğe bağlı
              &ldquo;Güvenilen Wi-Fi Pas Geçme&rdquo; özelliği için bağlı olunan Wi-Fi SSID adını cihaz içinde okumak
              amacıyla kullanılır. Konum bilgisi saklanmaz ve dışarı aktarılmaz.
            </li>
            <li>
              <strong>Kullanım Erişimi (PACKAGE_USAGE_STATS) ve Yüklü Uygulama Listesi:</strong> Yalnızca kullanıcı
              uygulama bazlı otomatik VPN başlatma kuralı tanımlarsa, seçili uygulamanın açıldığını cihaz içinde
              algılamak için kullanılır. Yüklü uygulama listesi cihaz dışına çıkarılmaz.
            </li>
            <li>
              <strong>Ön Plan Hizmeti ve Bildirimler (FOREGROUND_SERVICE_SPECIAL_USE / POST_NOTIFICATIONS):</strong>{' '}
              Aktif VPN tünelinin kesintisiz çalışması ve kullanıcıya bağlantı durumunun şeffaf biçimde bildirilmesi
              için kullanılır.
            </li>
          </ul>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2">
            Veri Silme ve İletişim
          </h3>
          <p className="text-xs sm:text-sm">
            Uygulama içinden profilleri, bağlantı geçmişini ve kayıtlı parolaları dilediğiniz zaman silebilir veya
            uygulamayı cihazınızdan kaldırarak tüm yerel verileri kalıcı olarak temizleyebilirsiniz. Gizlilikle ilgili
            sorularınız için:{' '}
            <a
              href={`mailto:${PRIVACY_CONTACT_EMAIL}`}
              className="font-medium text-[#D92D20] dark:text-red-400 underline"
            >
              {PRIVACY_CONTACT_EMAIL}
            </a>
          </p>
        </section>

        {/* English Section for Google Play Review */}
        <section className="space-y-4 text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-6 border-t border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            2. Privacy Policy (English)
          </h2>

          <p>
            <strong>FortiQuick</strong> is an independent SSL VPN client for Android that connects solely to
            user-configured corporate or institutional Fortinet-compatible SSL VPN gateways. The developer does not
            operate remote VPN relay servers, does not serve ads, does not use third-party analytics SDKs, and does not
            collect, log, or sell user browsing traffic.
          </p>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-1">
            Local Storage &amp; Security
          </h3>
          <p className="text-xs sm:text-sm">
            All VPN profiles (gateway hostname, port, realm, username, pinned SHA-256 certificate fingerprint, trusted
            Wi-Fi SSIDs, per-app rules, and local session history) remain strictly on the user&rsquo;s device. If the
            user opts to remember a VPN password, it is encrypted locally via <strong>Android Keystore (AES-256-GCM)</strong>{' '}
            and transmitted exclusively over TLS directly to the user-specified VPN gateway during authentication.
          </p>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-1">
            Android VpnService &amp; Permissions Disclosure
          </h3>
          <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm">
            <li>
              <strong>Android VpnService (BIND_VPN_SERVICE):</strong> Core functionality used solely to create a
              device-level encrypted SSL VPN tunnel to the gateway configured by the user. Traffic is encrypted from the
              device to the user&rsquo;s VPN endpoint and is never inspected, monetized, redirected, or shared with
              third parties.
            </li>
            <li>
              <strong>Location &amp; Wi-Fi State (ACCESS_FINE_LOCATION / ACCESS_WIFI_STATE):</strong> Used solely
              on-device to read the active Wi-Fi SSID when the user configures Trusted Wi-Fi Bypass rules. Location
              coordinates are never collected, stored, or transmitted.
            </li>
            <li>
              <strong>Usage Access (PACKAGE_USAGE_STATS) &amp; Launcher Queries:</strong> Optional capability enabled
              only when the user selects specific apps for automatic VPN connection. All foreground-app detection occurs
              strictly on-device; installed app lists are never uploaded or shared.
            </li>
            <li>
              <strong>Foreground Service (specialUse) &amp; Notifications:</strong> Required to maintain an active VPN
              tunnel and display a clear, persistent status notification whenever the VPN or optional auto-trigger
              watcher is running.
            </li>
          </ul>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-1">
            Data Deletion &amp; Contact
          </h3>
          <p className="text-xs sm:text-sm">
            Because all data is stored locally on your device, you can delete profiles, logs, or saved credentials at
            any time inside the app, or remove all data permanently by uninstalling FortiQuick. For privacy inquiries,
            contact:{' '}
            <a
              href={`mailto:${PRIVACY_CONTACT_EMAIL}`}
              className="font-medium text-[#D92D20] dark:text-red-400 underline"
            >
              {PRIVACY_CONTACT_EMAIL}
            </a>
          </p>
        </section>
      </article>
    </div>
  );
};
