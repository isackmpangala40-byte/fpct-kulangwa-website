const CACHE_NAME = "fpct-offline-v21";
const PRECACHE_URLS = [
  "index.html",
  "inde.html",
  "vikundi.html",
  "about.html",
  "why-us.html",
  "testimonials.html",
  "contact.html",
  "explore.html",
  "fathers-ministry.html",
  "leadership.html",
  "media-events.html",
  "ministries.html",
  "sermons.html",
  "women-ministry.html",
  "worship-schedule.html",
  "youth-children.html",
  "css/style.css",
  "css/bootstrap.min.css",
  "js/script.js",
  "js/group-investment.js",
  "js/bootstrap.bundle.min.js",
  "assets/vendor/bootstrap-icons/bootstrap-icons.css",
  "assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff2",
  "assets/images/1.JPG",
  "assets/images/2.PNG",
  "assets/images/3.jpg",
  "assets/images/4.jpg",
  "assets/images/5.jpg",
  "assets/images/6.jpg",
  "assets/images/7.jpg",
  "assets/images/8.jpg",
  "assets/images/9.jpg",
  "assets/images/10.jpg",
  "assets/images/church-admin-yohana-mpangala.jpg",
  "assets/images/church-community-gathering-1.jpg",
  "assets/images/church-community-gathering-2.jpg",
  "assets/images/church-family-fellowship.jpg",
  "assets/images/church-meeting-fellowship.jpg",
  "assets/images/fpct-leadership-history-1964-2019.jpg",
  "assets/images/fpct-logo.jpg",
  "assets/images/hero-bible.png",
  "assets/images/hero-church.png",
  "assets/images/hero-church-dawn.svg",
  "assets/images/hero-sanctuary.svg",
  "assets/images/hero-surrender.png",
  "assets/images/hero-worship.svg",
  "assets/images/worship-background-blue.jpg",
  "assets/images/church-worship-background.jpg",
  "assets/images/church-stage-background.jpg",
  "assets/images/huima-children-youth-curriculum-2024.jpg",
  "assets/images/leader-placeholder.svg",
  "assets/images/national-bishop-general.jpg",
  "assets/images/national-deputy-bishop.jpg",
  "assets/images/national-general-secretary.jpg",
  "assets/images/national-leadership-2025-2029-poster.jpg",
  "assets/images/national-leadership-poster.jpg",
  "assets/images/national-public-service-officer.jpg",
  "assets/images/parenting-encouragement-message.jpg",
  "assets/images/self-belief-encouragement-message.jpg"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    const urls = PRECACHE_URLS.map((path) => new URL(path, self.registration.scope));
    await cache.addAll(urls);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("fpct-offline-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const requestUrl = new URL(request.url);
  if (request.method !== "GET" || requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        const cachedPage = await cache.match(request, { ignoreSearch: true });
        if (cachedPage) return cachedPage;
        const homePage = await cache.match(new URL("index.html", self.registration.scope));
        return homePage || Response.error();
      }
    })());
    return;
  }

  if (/\.(css|js)$/.test(requestUrl.pathname)) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return cache.match(request) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cachedResponse = await cache.match(request);
    if (cachedResponse) return cachedResponse;

    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return Response.error();
    }
  })());
});
