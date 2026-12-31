import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import express from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const PROBE_TIMEOUT_MS = 5000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateLimitStore.get(clientKey);
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 192 && b === 0) return true; // IETF protocol / TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmark
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().trim();
  if (net.isIPv4(ip)) {
    return isBlockedIpv4(ip);
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) return true; // Link-local
    if (ip.startsWith('ff')) return true; // Multicast
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isBlockedIpv4(mapped);
      }
      return true;
    }
    return false;
  }
  return true;
}

interface ProbeResponse {
  reachable: boolean;
  host: string;
  port: number;
  resolvedIp?: string;
  latencyMs?: number;
  tlsProtocol?: string;
  authorized?: boolean;
  certSubject?: string;
  certIssuer?: string;
  certValidTo?: string;
  sha256Fingerprint?: string;
  fortiGateDetected?: boolean;
  httpStatus?: number | null;
  error?: string;
}

async function probeFortiGateway(host: string, port: number, realm: string): Promise<ProbeResponse> {
  const trimmedHost = host.trim().toLowerCase();
  if (
    !trimmedHost ||
    trimmedHost.length > 253 ||
    !/^[a-z0-9.-]+$/.test(trimmedHost) ||
    trimmedHost.startsWith('.') ||
    trimmedHost.endsWith('.') ||
    trimmedHost.startsWith('-') ||
    trimmedHost.endsWith('-') ||
    !trimmedHost.includes('.') ||
    trimmedHost === 'localhost' ||
    trimmedHost.endsWith('.local') ||
    trimmedHost.endsWith('.internal')
  ) {
    return {
      reachable: false,
      host: trimmedHost,
      port,
      error: 'Geçerli bir genel sunucu alan adı veya genel IPv4 adresi girin.',
    };
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return {
      reachable: false,
      host: trimmedHost,
      port,
      error: 'Port 1 ile 65535 arasında olmalıdır.',
    };
  }

  const sanitizedRealm = realm.trim().replace(/^\/+/, '');
  if (sanitizedRealm.length > 100 || !/^[a-zA-Z0-9_\-/]*$/.test(sanitizedRealm)) {
    return {
      reachable: false,
      host: trimmedHost,
      port,
      error: 'Realm yolu yalnızca harf, rakam, tire, alt çizgi ve / içerebilir.',
    };
  }

  let resolvedAddresses: { address: string; family: number }[];
  try {
    resolvedAddresses = await dns.lookup(trimmedHost, { all: true, verbatim: true });
  } catch {
    return {
      reachable: false,
      host: trimmedHost,
      port,
      error: 'Sunucu DNS kaydı çözümlenemedi. Alan adını kontrol edin.',
    };
  }

  if (!resolvedAddresses.length || resolvedAddresses.some((entry) => isBlockedIp(entry.address))) {
    return {
      reachable: false,
      host: trimmedHost,
      port,
      error: 'Yerel veya özel ağ adreslerine güvenlik nedeniyle doğrudan test yapılamaz.',
    };
  }

  const target = resolvedAddresses.find((r) => r.family === 4) ?? resolvedAddresses[0];
  const startedAt = Date.now();

  return new Promise<ProbeResponse>((resolve) => {
    let settled = false;
    const finish = (result: ProbeResponse) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect({
      host: target.address,
      port,
      servername: net.isIP(trimmedHost) ? undefined : trimmedHost,
      rejectUnauthorized: false,
      timeout: PROBE_TIMEOUT_MS,
    });

    let responseChunks = '';
    let handshakeLatency = 0;
    let certMeta: Partial<ProbeResponse> = {};

    socket.setTimeout(PROBE_TIMEOUT_MS);

    socket.on('secureConnect', () => {
      handshakeLatency = Math.max(1, Date.now() - startedAt);
      const cert = socket.getPeerCertificate();
      const rawFp = typeof cert?.fingerprint256 === 'string' ? cert.fingerprint256 : '';
      const compactSha256 = rawFp.replace(/:/g, '').toLowerCase();

      const pickStr = (val: string | string[] | undefined): string | undefined =>
        Array.isArray(val) ? val[0] : val;

      certMeta = {
        resolvedIp: target.address,
        latencyMs: handshakeLatency,
        tlsProtocol: socket.getProtocol() ?? undefined,
        authorized: socket.authorized,
        certSubject: pickStr(cert?.subject?.CN) || pickStr(cert?.subject?.O) || trimmedHost,
        certIssuer: pickStr(cert?.issuer?.O) || pickStr(cert?.issuer?.CN) || 'Bilinmeyen Sağlayıcı',
        certValidTo: cert?.valid_to,
        sha256Fingerprint: compactSha256 || undefined,
      };

      const pathTarget = sanitizedRealm ? `/${sanitizedRealm}` : '/remote/info';
      socket.write(
        `GET ${pathTarget} HTTP/1.1\r\nHost: ${trimmedHost}\r\nUser-Agent: FortiQuick-Probe/1.0\r\nConnection: close\r\n\r\n`,
      );
    });

    socket.on('data', (chunk: Buffer) => {
      if (responseChunks.length < 8192) {
        responseChunks += chunk.toString('utf8', 0, Math.min(chunk.length, 8192 - responseChunks.length));
      }
      if (responseChunks.length >= 2048 || responseChunks.includes('\r\n\r\n')) {
        socket.end();
      }
    });

    socket.on('end', () => {
      const statusMatch = responseChunks.match(/^HTTP\/\d\.\d\s+(\d{3})/i);
      const httpStatus = statusMatch ? Number(statusMatch[1]) : null;
      const lowerBody = responseChunks.toLowerCase();
      const fortiGateDetected =
        lowerBody.includes('fortigate') ||
        lowerBody.includes('forticlient') ||
        lowerBody.includes('svpncookie') ||
        lowerBody.includes('/remote/login') ||
        lowerBody.includes('sslvpn');

      finish({
        reachable: true,
        host: trimmedHost,
        port,
        ...certMeta,
        httpStatus,
        fortiGateDetected,
      });
    });

    socket.on('timeout', () => {
      socket.destroy();
      finish({
        reachable: false,
        host: trimmedHost,
        port,
        error: 'Sunucu yanıt süresi zaman aşımına uğradı (5 sn). Port veya güvenlik duvarını kontrol edin.',
      });
    });

    socket.on('error', () => {
      socket.destroy();
      finish({
        reachable: false,
        host: trimmedHost,
        port,
        error: 'TLS bağlantısı kurulamadı. Sunucu kapalı veya belirtilen SSL VPN portu erişilemiyor.',
      });
    });
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  const privacyPolicyHtml = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FortiQuick — Gizlilik Politikası & Privacy Policy</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F6F7F9; color: #0F172A; margin: 0; padding: 24px 16px; line-height: 1.65; }
    main { max-width: 780px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; padding: 32px; }
    h1 { margin: 8px 0 4px; font-size: 26px; }
    h2 { margin-top: 28px; font-size: 19px; border-top: 1px solid #E2E8F0; padding-top: 20px; }
    h3 { margin-top: 18px; font-size: 15px; }
    .badge { color: #D92D20; font-weight: 700; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; }
    .meta { color: #64748B; font-size: 13px; margin-bottom: 20px; }
    .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px 16px; font-size: 14px; }
    ul { padding-left: 20px; }
    li { margin-bottom: 8px; }
    a { color: #D92D20; }
  </style>
</head>
<body>
  <main>
    <div class="badge">FortiQuick — SSL VPN Yöneticisi</div>
    <h1>Gizlilik Politikası &amp; Privacy Policy</h1>
    <div class="meta">Son güncelleme / Last updated: 31 Aralık 2026 / December 31, 2026 · İletişim / Contact: <a href="mailto:draliunal@gmail.com">draliunal@gmail.com</a></div>

    <h2>1. Türkçe Gizlilik Politikası</h2>
    <p><strong>FortiQuick</strong>, kullanıcıların yalnızca kendi yapılandırdıkları kurumsal veya kişisel Fortinet uyumlu SSL VPN sunucularına bağlanmasını sağlayan bağımsız bir Android SSL VPN uygulamasıdır. Geliştirici tarafından işletilen bir VPN sunucusu, reklam ağı, üçüncü taraf analitik aracı veya trafik günlüğü bulunmaz.</p>
    <div class="box"><strong>Cihaz İçi Şifreleme &amp; Sıfır Veri Paylaşımı:</strong> VPN profil bilgileri (sunucu adresi, port, realm, kullanıcı adı, SHA-256 sertifika parmak izi, güvenilen Wi-Fi listesi ve yerel bağlantı geçmişi) yalnızca cihazınızda saklanır. Parola kaydetme seçilirse parola Android Keystore (AES-256-GCM) ile cihaz içinde şifrelenir ve geliştiriciye veya üçüncü taraflara asla gönderilmez.</div>
    <h3>Android VpnService ve İzin Kullanımı</h3>
    <ul>
      <li><strong>VpnService (BIND_VPN_SERVICE):</strong> Uygulamanın temel işlevidir. Yalnızca kullanıcının belirlediği SSL VPN sunucusuna şifreli TLS tüneli açmak için kullanılır. Ağ trafiği izlenmez, kaydedilmez, satılmaz veya reklam amaçlı yönlendirilmez.</li>
      <li><strong>Konum ve Wi-Fi Durumu (ACCESS_FINE_LOCATION / ACCESS_WIFI_STATE):</strong> Yalnızca isteğe bağlı Güvenilen Wi-Fi Pas Geçme kuralı için aktif Wi-Fi SSID adını cihaz içinde okumak amacıyla kullanılır; konum verisi saklanmaz veya paylaşılmaz.</li>
      <li><strong>Kullanım Erişimi (PACKAGE_USAGE_STATS) ve Yüklü Uygulamalar:</strong> Yalnızca kullanıcı uygulama bazlı otomatik VPN tetikleyici açarsa seçili uygulamanın ön plana geldiğini cihaz içinde algılamak için kullanılır.</li>
      <li><strong>Ön Plan Hizmeti (FOREGROUND_SERVICE_SPECIAL_USE) ve Bildirimler:</strong> Aktif VPN tünelini kesintisiz sürdürmek ve kullanıcıya şeffaf durum bildirimi göstermek için kullanılır.</li>
    </ul>
    <h3>Veri Silme ve İletişim</h3>
    <p>Tüm veriler yerel olarak cihazınızda tutulduğundan profilleri ve geçmişi uygulama içinden silebilir veya uygulamayı kaldırarak tüm verileri kalıcı olarak temizleyebilirsiniz. İletişim: <a href="mailto:draliunal@gmail.com">draliunal@gmail.com</a></p>

    <h2>2. Privacy Policy (English)</h2>
    <p><strong>FortiQuick</strong> is an independent Android SSL VPN client that connects strictly to user-configured corporate or institutional Fortinet-compatible SSL VPN gateways. The developer does not operate central VPN relay servers, does not display ads, does not include third-party analytics SDKs, and does not collect, log, or sell user network traffic.</p>
    <h3>Local Storage &amp; Security</h3>
    <p>All VPN profiles (gateway host, port, realm, username, pinned SHA-256 certificate fingerprint, trusted Wi-Fi SSIDs, per-app rules, and local session logs) are stored solely on the user's device. Optional saved passwords are encrypted locally using <strong>Android Keystore (AES-256-GCM)</strong> and are sent exclusively over TLS directly to the user-specified VPN gateway during login.</p>
    <h3>Android VpnService &amp; Permissions Disclosure</h3>
    <ul>
      <li><strong>Android VpnService (BIND_VPN_SERVICE):</strong> Core functionality used solely to create an encrypted device-level SSL VPN tunnel to the user-configured VPN gateway. Traffic is never inspected, monetized, redirected, or shared with third parties.</li>
      <li><strong>Location &amp; Wi-Fi State (ACCESS_FINE_LOCATION / ACCESS_WIFI_STATE):</strong> Used solely on-device to read the current Wi-Fi SSID for the optional Trusted Wi-Fi Bypass feature. Location data is never stored or transmitted.</li>
      <li><strong>Usage Access (PACKAGE_USAGE_STATS) &amp; Launcher Queries:</strong> Optional feature used strictly on-device when the user configures per-app automatic VPN triggering. Installed app lists never leave the device.</li>
      <li><strong>Foreground Service (specialUse) &amp; Notifications:</strong> Used to keep the active VPN tunnel stable and display a persistent status notification while connected or watching selected apps.</li>
    </ul>
    <h3>Data Deletion &amp; Contact</h3>
    <p>Users may delete any profile, log, or stored password inside the app at any time, or uninstall FortiQuick to permanently erase all local data. Contact: <a href="mailto:draliunal@gmail.com">draliunal@gmail.com</a></p>
  </main>
</body>
</html>`;

  app.get(['/privacy', '/privacy-policy'], (_req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(privacyPolicyHtml);
  });

  app.post('/api/vpn/probe', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        reachable: false,
        error: 'Çok fazla test isteği gönderildi. Lütfen 1 dakika sonra tekrar deneyin.',
      });
      return;
    }

    const host = typeof req.body?.host === 'string' ? req.body.host : '';
    const port = Number(req.body?.port ?? 443);
    const realm = typeof req.body?.realm === 'string' ? req.body.realm : '';

    const result = await probeFortiGateway(host, port, realm);
    res.status(200).json(result);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    process.env.DISABLE_HMR = 'true';
    const noWsViteClient = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`;
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(noWsViteClient);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FortiQuick server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
