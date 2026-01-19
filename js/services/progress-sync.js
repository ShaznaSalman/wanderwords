/* SERVICES layer — cloud sync of progress. Offline first: progress is always kept in this browser (local-store.js).
   When signed in: pull the cloud copy (ww_pull), merge it with this one (mergeState in domain/progress.js),
   and push the result (ww_push). The database merges by the same rules, so two devices syncing at the
   same moment never lose a stamp, a word or a mile. */
const Cloud = (() => {
  const ready = Api.ready;
  let user = null, status = ready ? 'out' : 'off', busy = false, again = false, timer = null;
  const set = s => { status = s; Bus.emit('cloud', s) };
  const backTo = () => /^https?:$/.test(location.protocol) ? location.origin + location.pathname : Api.config.siteUrl;
  const local = () => { const o = JSON.parse(JSON.stringify(S)); delete o.board; return o };

  async function sync() {
    if (!user) return; if (busy) { again = true; return }
    busy = true; set('syncing');
    try {
      const got = await Api.client().rpc('ww_pull');
      if (got.error) throw got.error;
      if (got.data) {
        const before = JSON.stringify(local()), merged = mergeState(local(), got.data);
        if (JSON.stringify(merged) !== before) {
          const board = S.board; S = Object.assign(DEF(), merged, { board });
          LocalStore.write(KEY, S); Bus.emit('state-replaced');
        }
      }
      const r = await Api.client().rpc('ww_push', { p: local() });
      if (r.error) throw r.error;
      set('ok');
    } catch (e) { console.warn('sync failed', e); set(navigator.onLine === false ? 'offline' : 'error') }
    finally { busy = false; if (again) { again = false; sync() } }
  }
  // every save queues a sync a moment later, so a burst of answers becomes one request
  Bus.on('saved', () => { if (!user) return; clearTimeout(timer); timer = setTimeout(sync, 2500) });

  return {
    get ready() { return ready }, get user() { return user }, get status() { return status },
    boot() {
      if (!ready) return;
      try {
        Api.client().auth.onAuthStateChange((ev, session) => {
          const u = session?.user || null, changed = (u && u.id) !== (user && user.id); user = u;
          if (!user) return set('out');
          if (changed) { set('syncing'); setTimeout(sync, 0) }
        });
      } catch (e) { console.warn(e); set('error') }
      addEventListener('online', () => user && sync());
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && user) sync() });
    },
    sync,
    sendLink: async email => { const r = await Api.client().auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: backTo() } }); return r.error?.message || '' },
    verify: async (email, token) => { const r = await Api.client().auth.verifyOtp({ email, token, type: 'email' }); return r.error?.message || '' },
    async signOut() { await Api.client().auth.signOut(); user = null; set('out') },
    async deleteCloudCopy() { if (!user) return 'Not signed in'; const r = await Api.client().rpc('ww_delete_my_progress'); return r.error?.message || '' }
  };
})();
