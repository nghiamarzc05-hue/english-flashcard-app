const CACHE_NAME = 'flashcard-pro-v29';
const ASSETS = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './grammar.js',
    './irregular-verbs.js',
    './idioms.js',
    './manifest.json',
    './data/grammar.js',
    './data/irregular-verbs.js',
    './data/idioms.js',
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
            ).then(() => Promise.all([cache.match('./index.html'), cache.match('./app.js')]))
             .then(([indexMatch, appMatch]) => {
                 if (!indexMatch || !appMatch) {
                     throw new Error('[sw] Thiếu asset tối thiểu (index.html hoặc app.js), hủy install.');
                 }
             });
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return Promise.all([cache.match('./index.html'), cache.match('./app.js')])
                .then(([indexMatch, appMatch]) => {
                    if (!indexMatch || !appMatch) {
                        console.warn('[sw] Cache mới thiếu asset tối thiểu, giữ cache cũ để phục vụ offline.');
                        return;
                    }
                    return caches.keys().then((keys) => {
                        return Promise.all(
                            keys.map((key) => {
                                if (key !== CACHE_NAME) {
                                    return caches.delete(key);
                                }
                            })
                        );
                    });
                });
        }).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    e.respondWith(
        caches.open(CACHE_NAME)
            .then((cache) => cache.match(e.request))
            .then((cachedResponse) => cachedResponse || caches.match(e.request))
            .then((cachedResponse) => {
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
