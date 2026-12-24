// 홈 화면 설치(PWA)와 푸시 알림을 위한 서비스 워커
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  // 미리보기에서 올린 사진은 이 브라우저에 둔 것을 돌려준다.
  const u = new URL(e.request.url);
  if (u.origin === self.location.origin && u.pathname.startsWith("/api/photos/demo-")) {
    e.respondWith(
      caches.open("haru-preview").then((c) => c.match(u.pathname)).then((r) => r || new Response(null, { status: 404 }))
    );
  }
});
self.addEventListener("push", (event) => {
  let data = { title: "하루 일기장", body: "", url: "/" };
  try { data = Object.assign(data, event.data.json()); } catch (e) {}
  event.waitUntil(
    self.registration.showNotification(data.title, { body: data.body, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: data.url } })
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow(url);
    })
  );
});
