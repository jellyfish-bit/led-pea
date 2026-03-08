const CACHE_NAME = 'led-v1';
const ASSETS = [
    '/',
    '/index.html',
    '/style.css',
    '/theme-blue.css',
    '/theme-amber.css',
    '/script.js',
    '/data.js',
    '/icon-180x180.png'
];

// Install: Cache UI assets
self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
    );
});

// Fetch: Serve from cache, fallback to network
self.addEventListener('fetch', (e) => {
    // Ignore API calls so they always go to the LED strip
    if (e.request.url.includes('192.168.')) {
        return fetch(e.request);
    }

    e.respondWith(
        caches.match(e.request).then(response => {
            return response || fetch(e.request);
        })
    );
});