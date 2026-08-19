// おしどり旅行 — オフライン対応の簡易 Service Worker
// 方針：ネットがあれば最新を取りに行き、なければキャッシュから返す（network-first）。
// これで「更新すれば新しい版が届く／圏外でも起動する」を両立します。
var CACHE = "oshidori-travel-v2";
var ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(ASSETS.map(function (u) {
        return c.add(u).catch(function () {});
      }));
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        // 自分（このアプリ）の古いキャッシュだけ消す。GitHub Pagesでは姉妹アプリと
        // 同じオリジンを共有するため、名前を絞らないと他アプリのキャッシュまで消してしまう
        if (k.indexOf("oshidori-travel-") === 0 && k !== CACHE) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      // 成功した同一オリジンの応答だけキャッシュする
      // （エラーページや公衆Wi-Fiのログイン画面でキャッシュを汚さない）
      if (res && res.ok && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy).catch(function () {}); });
        return res;
      }
      // サーバがエラー（404/500等）を返したときも、手元に良いキャッシュがあればそちらを返す
      return caches.match(e.request).then(function (hit) { return hit || res; });
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});
