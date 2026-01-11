/* Cloud sync settings. Leave url empty to keep progress on this computer only.
   Give this app its own Supabase project (not the one Kitchen Academy uses).
   The publishable key is meant to be public: the database's row level security
   decides what it can do. Never put a secret or service_role key in this file. */
window.CLOUD_CONFIG ||= {
  url: '',
  anonKey: '',
  siteUrl: 'https://shaznasalman.github.io/wanderwords/'
};
