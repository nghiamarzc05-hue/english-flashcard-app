const CACHE_NAME = 'flashcard-pro-v21';
const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './manifest.json',
    './data/group_1.js',
    './data/group_2.js',
    './data/group_3.js',
    './data/group_4.js',
    './data/group_5.js',
    './data/group_6.js',
    './data/group_7.js',
    './data/group_8.js',
    './data/group_9.js',
    './data/group_10.js',
    './data/group_11.js',
    './data/group_12.js',
    './data/group_13.js',
    './data/group_14.js',
    './data/group_15.js',
    './data/group_16.js',
    './data/group_17.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return Promise.allSettled(
                ASSETS.map((url) =>
                    cache.add(url).catch((err) => {
                        console.warn('[sw] Không thể cache:', url, err);
                    })
                )
            );
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        return caches.delete(key);
                    }
                })
            );
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        caches.match(e.request).then((cachedResponse) => {
            if (cachedResponse) return cachedResponse;
            return fetch(e.request).catch((err) => {
                if (e.request.mode === 'navigate') {
                    return caches.match('./index.html');
                }
                return Promise.reject(err);
            });
        })
    );
});
