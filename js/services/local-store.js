/* SERVICES layer — keeps progress in this browser (localStorage), so the app works with no account and offline. */
const LocalStore = {
  read(key, fallback) { try { const v = localStorage.getItem(key); return v == null ? fallback : JSON.parse(v) } catch (e) { return fallback } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true } catch (e) { return false } }
};
S = Object.assign(DEF(), LocalStore.read(KEY, {}) || {});
S.settings = Object.assign(DEF().settings, S.settings || {});
DEVICE = localStorage.getItem('wanderwordsDevice') || (() => { const d = 'd' + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('wanderwordsDevice', d) } catch (e) {} return d })();
S.xpBy ||= {}; if (!Object.keys(S.xpBy).length && S.xp) S.xpBy[DEVICE] = S.xp;
Bus.on('saved', () => { if (!LocalStore.write(KEY, S)) Bus.emit('notice', 'Your browser storage is full') });
