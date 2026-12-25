/**
 * =========================================================================
 * SERVICE WORKER — APP PWA "TOÁN MR.MINH" (KHO RIÊNG: toan-mr-minh)
 * =========================================================================
 * Chức năng chính:
 * 1. Lưu đệm khung app, Tập 1 (toan5_tap1.html) & Tập 2 (toan5_tap2.html) để mở nhanh và học offline.
 * 2. KHÔNG lưu đệm các request gửi tới Google Apps Script / Sheets để điểm
 *    và cấu hình của Ba / Thầy luôn cập nhật mới nhất.
 * 3. Khi cập nhật giao diện hoặc nội dung trên GitHub, chỉ cần tăng số
 *    phiên bản ở CACHE_NAME (ví dụ v2 -> v3) để điện thoại tự nhận bản mới.
 */
const CACHE_NAME = 'toan-mr-minh-v10';

/* Các tệp cốt lõi — tự động lưu đệm trọn bộ Tập 1 & Tập 2 để học offline */
const CORE_ASSETS = [
  './',
  './index.html',
  './toan5_tap1.html',
  './toan5_tap2.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

/* Bước cài đặt: nạp trước từng tệp an toàn (1 tệp lỗi không làm hỏng cả SW) */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((url) =>
          cache.add(url).catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

/* Bước kích hoạt: dọn sạch bộ nhớ đệm của các phiên bản cũ */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

/* Bước chặn mạng: ưu tiên mạng (Network-First), mất mạng tự trả bản lưu đệm */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  /* Bỏ qua các giao thức không phải http/https (extension trình duyệt...) */
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  /* Tuyệt đối KHÔNG cache API Google Apps Script & Google Sheets */
  if (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('script.googleusercontent.com') ||
    url.hostname.includes('docs.google.com')
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        /* Chỉ lưu đệm phản hồi thành công cùng nguồn hoặc CDN hợp lệ (KaTeX, fonts...) */
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
          const clone = res.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(req, clone))
            .catch(() => null);
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          /* Nếu điều hướng trang khi mất mạng hoàn toàn thì trả về trang chủ */
          if (req.mode === 'navigate') {
            return caches.match('./index.html');
          }
          return null;
        })
      )
  );
});
