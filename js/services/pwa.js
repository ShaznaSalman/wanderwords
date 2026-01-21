/* SERVICES layer — install as an app and work offline (service worker in sw.js). */
const Pwa = (() => {
  let prompt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('offline mode unavailable', e)));
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; Bus.emit('install') });
  addEventListener('appinstalled', () => { prompt = null; Bus.emit('install'); Bus.emit('notice', '📲 Wanderwords is installed') });
  return {
    get canInstall() { return !!prompt }, get installed() { return standalone() },
    get ios() { return /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone() },
    async install() { if (!prompt) return false; prompt.prompt(); const r = await prompt.userChoice; prompt = null; Bus.emit('install'); return r.outcome === 'accepted' }
  };
})();
