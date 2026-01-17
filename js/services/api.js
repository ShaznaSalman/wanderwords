/* SERVICES layer — the single connection to the backend (Supabase: Postgres, auth and its REST API).
   Everything that talks to the database goes through Api; the public key in config.js is safe to publish,
   because row level security in the database decides what it may do. */
const Api = (() => {
  const C = window.CLOUD_CONFIG || {};
  const ready = !!(C.url && C.anonKey && window.supabase?.createClient);
  let sb = null;
  const client = () => sb || (sb = supabase.createClient(C.url, C.anonKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'wanderwordsAuth' }
  }));
  // a whole table, a page at a time (the API returns at most 1000 rows per request)
  async function all(table, order) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      let q = client().from(table).select('*');
      for (const c of order) q = q.order(c, { ascending: true });
      const { data, error } = await q.range(from, from + 999);
      if (error) throw error;
      out.push(...data); if (data.length < 1000) return out;
    }
  }
  return { ready, config: C, client, all };
})();
