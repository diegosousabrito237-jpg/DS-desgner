(() => {
  const config = window.XR_CONFIG;
  if (!config || !window.supabase || !window.XR_PORTAL) return;
  const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: {flowType:'pkce', detectSessionInUrl:false, storageKey:'xr-client-session-v1', storage:window.localStorage}
  });
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      setTimeout(async () => {
        try { await window.XR_PORTAL.clear(); } finally { location.replace('/conta/'); }
      }, 0);
    } else if (event === 'TOKEN_REFRESHED' && session?.access_token) {
      setTimeout(() => { void window.XR_PORTAL.set(session.access_token).catch(()=>{}); }, 0);
    }
  });
  addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
})();
