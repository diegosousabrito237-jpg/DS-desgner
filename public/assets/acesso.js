(() => {
  const $ = id => document.getElementById(id);
  const admin = document.body.dataset.page === 'admin';
  const config = window.XR_CONFIG;
  const tell = (text, error = false) => {
    $('message').textContent = text;
    $('message').classList.toggle('error', error);
    $('message').hidden = !text;
  };
  const labels = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
    weak_password: 'Use uma senha de pelo menos 8 caracteres.',
    over_email_send_rate_limit: 'Limite de e-mails atingido. Tente novamente mais tarde.',
    over_request_rate_limit: 'Muitas tentativas. Aguarde e tente de novo.',
    signup_disabled: 'O cadastro ainda não foi ativado.',
    user_already_exists: 'Se já tem conta, use Entrar ou recupere a senha.',
    email_address_not_authorized: 'O envio para este endereço ainda não está habilitado no Supabase.',
    otp_expired: 'O link expirou. Solicite um novo.',
    same_password: 'Escolha uma senha diferente da anterior.'
  };
  const preview = !/^https?:$/.test(location.protocol) || !window.supabase || !config?.publishableKey;
  let mode = 'login';
  function bindModes() {
    document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', () => setMode(el.dataset.mode)));
    $('change-mode')?.addEventListener('click', () => setMode(mode === 'reset' ? 'login' : 'reset'));
  }
  if (preview) {
    if (!admin) bindModes();
    tell('Prévia local: o login precisa de um endereço web para funcionar.', true);
    document.querySelectorAll('form button').forEach(b => b.disabled = true);
    return;
  }
  const client = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
    auth: { flowType: 'pkce', detectSessionInUrl: !admin,
      storageKey: admin ? 'xr-admin-session-v1' : 'xr-client-session-v1',
      storage: admin ? window.sessionStorage : window.localStorage }
  });
  const callback = new URL('./', location.href);
  const inRecovery = !admin && new URLSearchParams(location.search).get('recuperar') === '1';
  const launchError = new URLSearchParams(location.search).get('error_code');
  const openedAfterSignup = !admin && new URLSearchParams(location.search).get('cadastro') === '1';
  const manage = !admin && new URLSearchParams(location.search).get('gerenciar') === '1';
  let recovery = inRecovery, adminCheck = 0, redirects = false, signingUp = false;
  let handlingConfirmation = openedAfterSignup, portalPending = false;
  async function enterPortal(session, force = false) {
    if (admin || !session || recovery || handlingConfirmation || signingUp || portalPending) return;
    portalPending = true;
    try {
      const ok = await window.XR_PORTAL.set(session.access_token);
      if (!ok) tell('Não foi possível liberar o portfólio. Confira seu e-mail e tente novamente.', true);
      else if (!manage || force) location.replace('/');
    } catch { tell('Sem conexão com o portfólio. Tente novamente.', true); }
    finally { portalPending = false; }
  }
  function setMode(next) {
    mode = next;
    const pass = $('access').elements.password;
    pass.required = next !== 'reset';
    pass.minLength = next === 'signup' ? 8 : 0;
    pass.autocomplete = next === 'signup' ? 'new-password' : 'current-password';
    pass.value = '';
    $('password-label').hidden = next === 'reset';
    $('submit').textContent = {login:'Entrar',signup:'Criar conta',reset:'Enviar link de recuperação'}[next];
    $('change-mode').textContent = next === 'reset' ? 'Voltar para o login' : 'Esqueci minha senha';
    document.querySelectorAll('[data-mode]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.mode === next)));
    if (!preview) tell('');
  }
  function showCustomer(session) {
    if (admin || redirects) return;
    $('guest').hidden = !!session;
    $('recovery').hidden = !recovery;
    $('session').hidden = !session || recovery;
    if (recovery && !session) {
      $('recovery').hidden = true;
      $('guest').hidden = false;
      setMode('reset');
      tell(launchError === 'otp_expired' ? labels.otp_expired : 'Abra o link no mesmo navegador usado para pedir a recuperação. Se não funcionar, solicite um novo.', true);
    }
    $('account-email').textContent = session?.user?.email ?? '';
    $('account-id').textContent = session?.user?.id ?? '';
  }
  async function checkOwner(session) {
    const seq = ++adminCheck;
    $('session').hidden = true;
    $('owner-title').textContent = '';
    $('owner-detail').textContent = '';
    if (!session?.access_token) { $('guest').hidden = false; return; }
    try {
      const response = await fetch('/.netlify/functions/xr-admin', {
        headers: { Authorization: 'Bearer ' + session.access_token }, cache: 'no-store'
      });
      if (seq !== adminCheck) return;
      if (response.status === 403 || response.status === 401) {
        await client.auth.signOut({ scope: 'local' }).catch(() => {});
        tell('Essa conta não tem acesso ao painel de administrador.', true);
        return;
      }
      if (!response.ok) {
        tell(response.status === 503 || response.status === 404
          ? 'O acesso do proprietário ainda precisa ser ativado no Netlify.'
          : 'Não foi possível verificar o acesso agora.', true);
        return;
      }
      const data = await response.json();
      if (seq !== adminCheck) return;
      if (data.ok !== true || typeof data.title !== 'string') {
        tell('Não foi possível verificar o acesso agora.', true);
        return;
      }
      $('owner-title').textContent = data.title;
      $('owner-detail').textContent = data.detail;
      $('guest').hidden = true;
      $('session').hidden = false;
      tell('');
    } catch {
      if (seq === adminCheck) tell('Não foi possível verificar o acesso agora.', true);
    }
  }
  const show = session => admin ? checkOwner(session) : showCustomer(session);
  const report = (e, fallback) => tell(labels[e?.code] ?? fallback, true);
  function formAction(id, action) {
    $(id)?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.currentTarget, btn = form.querySelector('button');
      if (btn.disabled) return;
      btn.disabled = true;
      tell('');
      try { await action(new FormData(form)); }
      catch (error) { report(error, 'Não foi possível concluir. Confira sua conexão e tente novamente.'); }
      finally { btn.disabled = false; }
    });
  }
  formAction('access', async data => {
    const email = String(data.get('email')).trim();
    const password = String(data.get('password') ?? '');
    if (admin || mode === 'login') {
      const {error} = await client.auth.signInWithPassword({email,password});
      if (error) report(error,'Não foi possível entrar. Confira os seus dados.');
      return;
    }
    if (mode === 'signup') {
      signingUp = true;
      try {
        const target = new URL(callback);
        target.searchParams.set('cadastro','1');
        const {data: result,error} = await client.auth.signUp({email,password,options:{emailRedirectTo:target.href}});
        if (error) report(error,'Não foi possível concluir o cadastro.');
        else if (result.session) {
          await client.auth.signOut({scope:'local'});
          setMode('login');
          tell('Conta criada. Entre agora com o e-mail e a senha cadastrados.');
        } else {
          setMode('login');
          tell('Confira o e-mail de confirmação. Depois, entre com o e-mail e a senha cadastrados.');
        }
      } finally { signingUp = false; }
      return;
    }
    const target = new URL(callback);
    target.searchParams.set('recuperar','1');
    if (recovery) { recovery = false; history.replaceState({}, '', callback.pathname); }
    const {error} = await client.auth.resetPasswordForEmail(email,{redirectTo:target.href});
    if (error) report(error,'Não foi possível enviar o link. Tente novamente mais tarde.');
    else tell('Se houver uma conta nesse e-mail, você receberá um link. Abra no mesmo navegador.');
  });
  formAction('new-password', async data => {
    if (!recovery) return;
    const {error} = await client.auth.updateUser({password:String(data.get('password'))});
    if (error) { report(error,'Não foi possível trocar a senha. Solicite um novo link.'); return; }
    recovery = false;
    history.replaceState({}, '', callback.pathname);
    const {data:{session}} = await client.auth.getSession();
    showCustomer(session);
    tell('Senha atualizada.');
  });
  $('signout').addEventListener('click', async () => {
    if (!admin) {
      try { if (!await window.XR_PORTAL.clear()) throw Error(); }
      catch { tell('Não foi possível encerrar o acesso ao site. Tente sair novamente.', true); return; }
    }
    const {error} = await client.auth.signOut({scope:'local'});
    if (error) { report(error,'Não foi possível sair. Tente novamente.'); return; }
    if (!admin) setMode('login');
    tell('Você saiu da conta.');
  });
  if (!admin) {
    bindModes();
    $('continue').addEventListener('click', async () => {
      const {data:{session}} = await client.auth.getSession();
      await enterPortal(session, true);
    });
    $('google').hidden = config.googleEnabled !== true;
    $('google').addEventListener('click', async () => {
      redirects = true;
      try {
        const {error} = await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.href}});
        if (error) { redirects = false; report(error,'O login com Google não está disponível agora.'); }
      } catch { redirects = false; tell('O login com Google não está disponível agora.', true); }
    });
  }
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recovery = true;
    if (['INITIAL_SESSION','SIGNED_IN','SIGNED_OUT','PASSWORD_RECOVERY','TOKEN_REFRESHED'].includes(event)) {
      setTimeout(async () => {
        if (!admin && handlingConfirmation) {
          if (event !== 'INITIAL_SESSION') return;
          if (session) {
            const result = await client.auth.signOut({scope:'local'});
            if (result.error) { tell('Não foi possível terminar a confirmação. Reabra a página de acesso.', true); return; }
          }
          handlingConfirmation = false;
          history.replaceState({}, '', callback.pathname);
          showCustomer(null);
          setMode('login');
          tell(session ? 'E-mail confirmado. Agora entre com o e-mail e a senha cadastrados.' : 'Entre com seu e-mail e senha. Se o link expirou, peça um novo cadastro.', !session);
          return;
        }
        if (!admin && signingUp && session) return;
        await show(session);
        if (!admin && session && !recovery) await enterPortal(session);
      }, 0);
    }
  });
  if (admin) window.addEventListener('pageshow', event => {
    if (event.persisted) { $('session').hidden = true; void client.auth.getSession().then(({data}) => checkOwner(data.session)); }
  });
})();
