/* Wanderwords service worker: the app works offline once it has been opened.
   - the app's own files: served from the cache straight away, and refreshed in the background
     (so a new version shows up on the next visit); bump VERSION when releasing to clear old caches
   - Google fonts: cached the first time they are used
   - the database (Supabase): always the network; the app has its own offline copy of the course and progress */
const VERSION = 'ww-2026-12-22c';
const SHELL = [
  './',
  'index.html',
  'css/style.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/content/data.js',
  'js/content/langs-more.js',
  'js/content/stops-more.js',
  'js/content/advanced.js',
  'js/content/extras.js',
  'js/domain/util.js',
  'js/domain/course.js',
  'js/domain/progress.js',
  'js/domain/game.js',
  'js/domain/answers.js',
  'js/domain/achievements.js',
  'js/config.js',
  'js/vendor/supabase-2.120.0.js',
  'js/services/local-store.js',
  'js/services/api.js',
  'js/services/content-repo.js',
  'js/services/progress-sync.js',
  'js/services/audio.js',
  'js/services/pwa.js',
  'js/ui/dom.js',
  'js/ui/router.js',
  'js/ui/people.js',
  'js/ui/flora.js',
  'js/ui/game-ui.js',
  'js/ui/hud.js',
  'js/ui/signin.js',
  'js/ui/views/stamp.js',
  'js/ui/views/board.js',
  'js/ui/views/route.js',
  'js/ui/views/lesson.js',
  'js/ui/views/story.js',
  'js/ui/views/phrasebook.js',
  'js/ui/views/conversations.js',
  'js/ui/views/sounds.js',
  'js/ui/views/worldmap.js',
  'js/ui/views/passport.js',
  'js/ui/views/settings.js',
  'js/main.js'
];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('ww-') && k !== VERSION && k !== 'ww-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(async c => {
      const key = req.mode === 'navigate' ? './' : req;
      const hit = await c.match(key, { ignoreSearch: true });
      const fresh = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r }).catch(() => hit);
      if (hit) { e.waitUntil(fresh); return hit }
      return fresh;
    }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open('ww-fonts').then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r })));
  }
});
