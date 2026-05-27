const CACHE_NAME = 'elina-pwa-v4';
const urlsToCache = [
    '/ELINA/assets/css/style.css',
    '/ELINA/assets/css/tailwind.css',
    '/ELINA/assets/js/app.js',
    '/ELINA/assets/img/logo2.png',
    '/ELINA/assets/img/logoELINA.svg'
];

self.addEventListener('install', event => {
    // Take over immediately
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(urlsToCache))
    );
});

self.addEventListener('activate', event => {
    // Claim all clients immediately & clean old caches
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    // Only handle GET requests
    if (event.request.method !== 'GET') return;

    // Never intercept PHP pages, API calls, or navigation requests
    const url = new URL(event.request.url);
    if (url.pathname.endsWith('.php')) return;
    if (event.request.mode === 'navigate') return;

    // Only cache static assets (css, js, images, fonts)
    const isStaticAsset = url.pathname.match(/\.(css|js|png|jpg|jpeg|svg|ico|woff2?|ttf|eot)$/);
    if (!isStaticAsset) return;

    // Network-first for static assets, fallback to cache
    event.respondWith(
        fetch(event.request)
            .then(response => {
                // Cache a copy of successful responses
                const responseClone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
                return response;
            })
            .catch(() => caches.match(event.request))
    );
});
