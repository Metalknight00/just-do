'use strict';

/* ==========================================================================
   Just do - Rappels (notifications Web Push)
   - Android / ordinateur : marche depuis le navigateur (sur ordinateur, le
     navigateur doit etre ouvert, meme reduit).
   - iPhone (iOS 16.4+) : seulement si Just do est ajoute a l'ecran
     d'accueil ; sinon on montre comment faire.
   L'appareil s'abonne, puis donne au serveur (fonctions push_setup et
   push_plan_set) ce qu'il faut pour envoyer au bon moment, meme appli
   fermee (fonction serveur push-rappels) :
   - le planning : quand un creneau ou une tache a heure fixe commence ;
   - le matin (8 h par defaut) : le programme du jour, avec le voeu ;
   - la fin du minuteur Pomodoro ;
   - le soir (20 h par defaut) : « Ta serie t'attend » si rien n'est fait ;
   - le dimanche a 19 h : le bilan de la semaine est pret.
   Le texte du voeu ne quitte jamais l'appareil. Sans compte, les titres du
   planning non plus : le serveur ne recoit que les heures, et sw.js ajoute
   le reste, garde ici (IndexedDB « justdo-sw »).
   ========================================================================== */
(function () {
  /* La cle publique des rappels (VAPID) vient du serveur de ce site
     (fonction push_vapid_public) : elle est creee et gardee sur Supabase,
     avec la cle privee qui va avec. */
  let vapidP = null;
  /* { on, hour, goal, endpoint, sig, at, planWas }
     hour : rappel du soir (20 h par defaut), goal : programme du matin (8 h
     par defaut), null = desactive ; sig, at : dernier envoi au serveur ;
     planWas : rappels du planning a rallumer avec le reste. */
  const K = 'justdo-notif';
  const K_SENT = 'justdo-plan-sent';    /* { sig, at } : derniere liste envoyee */
  const K_PLAN = 'justdo-plan-remind';  /* reglage des rappels du planning (planning.js) */
  const HOUR_DEF = 20;
  const GOAL_DEF = 8;
  const HOURS = [18, 19, 20, 21, 22];
  const GOAL_HOURS = [6, 7, 8, 9, 10, 12, 14, 17, 18, 19, 20, 21];
  const DAY = 86400000;

  const TX = {
    fr: {
      title: 'Rappels',
      desc: 'Ce que tu as à faire, au bon moment, même quand Just do est fermé : tes créneaux du planning, ton programme du matin, la fin de ton Pomodoro, et le soir si ta série est en danger.',
      on: 'Activés', off: 'Activer', turnOff: 'Tout désactiver', none: 'Désactivé',
      plan: 'Planning : ce que tu as à faire', planAt: 'Quand ça commence', planLead: '{n} min avant',
      planOff: 'Désactivé', planSet: 'Régler',
      goal: 'Programme du jour, le matin',
      hour: 'Rappel du soir, si rien n\'est fait',
      ami: 'Mes amis peuvent me motiver', amiSub: 'Vaut pour tous tes appareils', yes: 'Oui', no: 'Non',
      amiKo: 'Réglage pas enregistré. Vérifie ta connexion et réessaie.',
      device: 'Réglage de cet appareil : active aussi les rappels sur ton autre appareil (téléphone ou ordinateur). Sur ordinateur, ton navigateur doit être ouvert, même réduit.',
      blocked: 'Ton navigateur bloque maintenant les notifications de Just do : aucun rappel ne peut arriver.',
      fix: 'Comment les autoriser',
      done: 'Rappels activés sur cet appareil.',
      fail: 'Impossible d\'envoyer le test pour l\'instant. Vérifie ta connexion et réessaie.',
      test: 'Envoyer un test', testGo: 'Envoi…',
      testOk: 'C\'est parti : la notification arrive dans moins d\'une minute. Tu peux fermer Just do pour vérifier.',
      noWin: 'Rien reçu ? Dans Windows : Paramètres, Système, Notifications. Autorise ton navigateur et coupe « Ne pas déranger ».',
      noMac: 'Rien reçu ? Sur Mac : Réglages Système, Notifications. Autorise ton navigateur et coupe le mode Concentration.',
      noAndroid: 'Rien reçu ? Dans les réglages du téléphone, autorise les notifications de Just do (ou de ton navigateur) et coupe « Ne pas déranger ».',
      noIos: 'Rien reçu ? Réglages, Notifications, Just do : autorise-les, et coupe le mode Concentration.',
      noOther: 'Rien reçu ? Vérifie que ton système autorise les notifications de ton navigateur.'
    },
    en: {
      title: 'Reminders',
      desc: 'What you have to do, at the right time, even when Just do is closed: your schedule, your morning programme, the end of your Pomodoro, and in the evening if your streak is in danger.',
      on: 'On', off: 'Turn on', turnOff: 'Turn everything off', none: 'Off',
      plan: 'Schedule: what you have to do', planAt: 'When it starts', planLead: '{n} min before',
      planOff: 'Off', planSet: 'Set up',
      goal: 'Your day, in the morning',
      hour: 'Evening reminder, if nothing is done',
      ami: 'My friends can nudge me', amiSub: 'For all your devices', yes: 'Yes', no: 'No',
      amiKo: 'Setting not saved. Check your connection and try again.',
      device: 'Setting for this device: turn reminders on on your other device too (phone or computer). On a computer, your browser must be running, even minimised.',
      blocked: 'Your browser now blocks notifications from Just do: no reminder can reach you.',
      fix: 'How to allow them',
      done: 'Reminders are on for this device.',
      fail: 'Could not send the test right now. Check your connection and try again.',
      test: 'Send a test', testGo: 'Sending…',
      testOk: 'On its way: the notification arrives in less than a minute. You can close Just do to check.',
      noWin: 'Nothing? In Windows: Settings, System, Notifications. Allow your browser and turn off "Do not disturb".',
      noMac: 'Nothing? On Mac: System Settings, Notifications. Allow your browser and turn off Focus.',
      noAndroid: 'Nothing? In your phone settings, allow notifications from Just do (or your browser) and turn off "Do not disturb".',
      noIos: 'Nothing? Settings, Notifications, Just do: allow them, and turn off Focus.',
      noOther: 'Nothing? Check that your system allows notifications from your browser.'
    }
  };
  const lg = () => (localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr');
  const T = () => TX[lg()];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const readK = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const read = () => readK(K);
  const write = (v) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) { /* plein */ } };
  const p2 = (n) => String(n).padStart(2, '0');
  const dk = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const hourOf = (s) => (s.hour === undefined ? HOUR_DEF : s.hour);
  const goalOf = (s) => (s.goal === undefined ? GOAL_DEF : s.goal);

  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true;
  const isAndroid = () => /android/i.test(navigator.userAgent);
  const isOpera = () => /\bOPR\//.test(navigator.userAgent);
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const allowed = () => 'Notification' in window && Notification.permission === 'granted';
  /* pourquoi ca ne peut pas marcher ici (null = ca peut marcher) */
  function blocker() {
    if (isIOS() && !standalone()) return 'ios';
    if (!window.isSecureContext) return 'insecure';
    if (supported()) return null;
    if (navigator.brave) return isAndroid() ? 'braveAndroid' : 'brave';
    return 'unsupported';
  }
  /* cet appareil recoit vraiment les rappels envoyes par le serveur */
  const live = () => {
    const s = read();
    return !!(s.on && s.endpoint) && supported() && allowed();
  };

  function b64ToBytes(s) {
    const pad = '='.repeat((4 - s.length % 4) % 4);
    const b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
    return out;
  }

  /* ---------- Memoire partagee avec le service worker (sw.js) ---------- */
  function kv(mode, fn) {
    return new Promise((ok) => {
      if (!window.indexedDB) { ok(null); return; }
      try {
        const r = indexedDB.open('justdo-sw', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
        r.onerror = () => ok(null);
        r.onsuccess = () => {
          const db = r.result;
          try {
            const tx = db.transaction('kv', mode);
            const q = fn(tx.objectStore('kv'));
            tx.oncomplete = () => { db.close(); ok(q ? q.result : null); };
            tx.onerror = tx.onabort = () => { db.close(); ok(null); };
          } catch (e) { db.close(); ok(null); }
        };
      } catch (e) { ok(null); }
    });
  }
  const kvPut = (key, v) => kv('readwrite', (s) => s.put(v, key));
  const kvGet = (key) => kv('readonly', (s) => s.get(key));

  /* Le texte du voeu ne part jamais sur le serveur : le service worker
     l'ajoute lui-meme au programme du matin. */
  function mirrorVoeu() {
    const v = readK('justdo-voeu');
    kvPut('voeu', { text: typeof v.text === 'string' ? v.text.slice(0, 160) : '', lang: lg() });
  }

  /* ---------- Serveur ---------- */
  const auth = () => window.JustDoAuth || null;
  const uid = () => {
    const a = auth();
    const u = a && a.user();
    return u ? u.id : '';
  };
  function rpc(fn, body, extra) {
    const a = auth();
    if (!a) return Promise.reject(new Error('net'));
    const url = a.url + '/rest/v1/rpc/' + fn;
    const opts = Object.assign({ method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body) }, extra);
    if (!uid()) opts.headers.apikey = a.key;
    return (uid() ? a.fetch(url, opts) : fetch(url, opts)).then((r) => {
      if (!r.ok) throw new Error('net');
      return r;
    }, () => { throw new Error('net'); });
  }
  function vapidKey() {
    if (!vapidP) {
      vapidP = rpc('push_vapid_public', {}).then((r) => r.json()).then((k) => {
        if (typeof k !== 'string' || k.length < 80) throw new Error('net');
        return k;
      }).catch((e) => { vapidP = null; throw e; });
    }
    return vapidP;
  }
  function registration() {
    const v = typeof APP_VERSION === 'string' ? '?v=' + APP_VERSION : '';
    return navigator.serviceWorker.getRegistration()
      .then((reg) => reg || navigator.serviceWorker.register('sw.js' + v))
      .then(() => navigator.serviceWorker.ready);
  }
  /* l'abonnement de cet appareil, refait si le navigateur l'a perdu */
  function subscription() {
    return registration().then((reg) => reg.pushManager.getSubscription().then((old) => old ||
      vapidKey().then((k) => reg.pushManager.subscribe({ userVisibleOnly: true,
        applicationServerKey: b64ToBytes(k) }).catch((e) => {
        throw new Error(Notification.permission === 'denied' ? 'denied' : 'push');
      }))));
  }

  function planCfg() {
    const p = window.JustDoPlan;
    return p && p.remindCfg ? p.remindCfg() : { on: false, lead: 0, kinds: {} };
  }
  /* tout ce que le serveur doit savoir de cet appareil */
  function wanted(sub) {
    const j = sub.toJSON(), s = read(), c = planCfg();
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { r = null; }
    let tz = 'UTC';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { /* ignore */ }
    return {
      p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth,
      p_tz: tz, p_lang: lg(),
      p_last_active: r && r.todayOn ? dk(new Date()) : null, p_streak: r ? r.count : 0,
      p_hour: hourOf(s), p_goal: goalOf(s),
      p_plan: c.on, p_lead: c.lead, p_kinds: Object.keys(c.kinds).filter((x) => c.kinds[x])
    };
  }

  /* Les envois se suivent (jamais deux a la fois) : un « desactiver » n'est
     pas annule par un envoi parti juste avant. */
  let chain = Promise.resolve();
  const queue = (fn) => {
    const p = chain.then(fn);
    chain = p.catch(() => {});
    return p;
  };
  /* Abonnement et reglages : envoyes seulement s'ils ont change (ou tous
     les 3 jours). Rend true si cet appareil recoit les rappels. */
  function sync(force) {
    return queue(() => {
      if (!read().on || blocker() || !allowed()) return false;
      return subscription().then((sub) => {
        const body = wanted(sub);
        const sig = uid() + JSON.stringify(body);
        const s = read();
        if (!force && s.sig === sig && Date.now() - (s.at || 0) < 3 * DAY) return true;
        return rpc('push_setup', body).then(() => {
          const c = read();
          const old = c.endpoint;
          write(Object.assign(c, { endpoint: body.p_endpoint, sig: sig, at: Date.now() }));
          if (old && old !== body.p_endpoint) {
            rpc('push_delete', { p_endpoint: old }).catch(() => { /* deja parti */ });
          }
          return true;
        });
      });
    });
  }
  /* au lancement, au retour dans l'appli et apres chaque action : le serveur
     sait si la journee est deja validee, donc pas de rappel inutile */
  let pingT = 0;
  function ping() {
    if (!read().on) return;
    mirrorVoeu();
    clearTimeout(pingT);
    pingT = setTimeout(() => sync().catch(() => { /* hors ligne : on reessaiera */ }), 1500);
  }

  /* minuteur Pomodoro : fin prevue (ms) ou null quand il s'arrete.
     leaving : la page se ferme, l'envoi doit partir quand meme */
  function timer(endMs, kind, leaving) {
    if (!live()) return;
    rpc('push_timer', {
      p_endpoint: read().endpoint,
      p_end: endMs ? new Date(endMs).toISOString() : null,
      p_kind: kind === 'focus' ? 'focus' : 'brk'
    }, leaving ? { keepalive: true } : null).catch(() => { /* hors ligne */ });
  }

  /* ---------- Planning : ce qu'il y a a faire dans les 14 jours ----------
     planning.js donne la liste a chaque changement :
     [{ k: cle, a: debut, e: fin (secondes), t: type, n: titre, i: salle }].
     Avec un compte, elle vaut pour tous ses appareils : modifier son
     planning sur l'ordinateur met aussi a jour les rappels du telephone. */
  let planList = null;
  let planT = 0;
  let planOff = 0;      /* derniere reponse « off » : aucun appareil ne veut de ces rappels */
  function sigOf(txt) {
    let h = 5381, g = 52711;
    for (let i = 0; i < txt.length; i++) {
      const c = txt.charCodeAt(i);
      h = ((h * 33) ^ c) >>> 0;
      g = ((g * 31) + c) >>> 0;
    }
    return txt.length + '.' + h.toString(36) + '.' + g.toString(36);
  }
  const forgetSent = () => { planOff = 0; localStorage.removeItem(K_SENT); };
  /* utile de preparer la liste ? (compte connecte, ou rappels actives ici) */
  const wantsPlan = () => !!uid() || live();

  function plan(list, now) {
    planList = list;
    if (live()) {
      const m = { lang: lg(), ev: {}, days: {} };
      list.forEach((x) => {
        if (x.t === 'day') m.days[x.k.slice(2)] = x.n;
        else m.ev[x.k] = { n: x.n, i: x.i || '' };
      });
      kvPut('plan', m);
    }
    clearTimeout(planT);
    planT = 0;
    if (now) return sendPlan(true);
    planT = setTimeout(sendPlan, 2500);
    return null;
  }
  function sendPlan(leaving) {
    clearTimeout(planT);
    planT = 0;
    const u = uid(), ep = live() ? read().endpoint : null;
    const c = planCfg();
    if (!planList || !(u || ep)) return Promise.resolve(false);
    /* sans compte : ni titres ni salles, et seulement ce que cet appareil veut */
    const ev = u ? planList : planList.filter((x) => c.on && c.kinds[x.t])
      .map((x) => ({ k: x.k, a: x.a, e: x.e, t: x.t }));
    const txt = JSON.stringify({ p_endpoint: ep, p_events: ev });
    const sig = u + sigOf((u ? '' : ep) + JSON.stringify(ev));
    const sent = readK(K_SENT);
    if (sent.sig === sig && Date.now() - (sent.at || 0) < DAY / 2) return Promise.resolve(true);
    if (planOff && Date.now() - planOff < 600000) return Promise.resolve(false);
    return rpc('push_plan_set', { p_endpoint: ep, p_events: ev },
      leaving === true && txt.length < 60000 ? { keepalive: true } : null)
      .then((r) => r.json()).then((n) => {
        planOff = n === 'off' ? Date.now() : 0;
        try { localStorage.setItem(K_SENT, JSON.stringify({ sig: sig, at: Date.now() })); } catch (e) { /* plein */ }
        return !planOff;
      }).catch(() => false);
  }
  /* un reglage a change : la liste repart si elle est voulue */
  function changed() {
    forgetSent();
    const p = window.JustDoPlan;
    return sync().then(() => { if (p && p.pushPlan) p.pushPlan(); }, () => {});
  }
  /* rappels du planning deja montres par le service worker { cle: date } */
  const shown = () => kvGet('planlog').then((o) => o || {});

  /* ---------- Activer, desactiver, essayer ---------- */
  /* Rend { ok } ou { ok: false, why } (voir guide) ; ne montre rien. set :
     reglages a changer en meme temps ({ hour, goal }). A appeler au toucher
     d'un bouton : le navigateur demande alors la permission. */
  function activate(set) {
    const why = need();
    if (why) return Promise.resolve({ ok: false, why: why });
    const before = read();
    let ask = null;
    try { ask = Notification.requestPermission(); } catch (e) { ask = null; }
    return Promise.resolve(ask).then((p) => {
      if (!allowed()) throw new Error(p === 'denied' ? 'denied' : 'default');
      write(Object.assign({}, before, { on: true, sig: '' }, set));
      return sync(true);
    }).then(() => {
      mirrorVoeu();
      changed();
      return { ok: true };
    }).catch((e) => {
      write(before);
      let c = e && e.message;
      /* l'abonnement a echoue : dans Brave, c'est le reglage push ; dans
         Opera, une version trop ancienne */
      if (c === 'push') c = navigator.brave ? (isAndroid() ? 'braveAndroid' : 'brave') : isOpera() ? 'opera' : 'broken';
      return { ok: false, why: ['denied', 'default', 'brave', 'braveAndroid', 'opera', 'broken'].indexOf(c) >= 0 ? c : 'net' };
    });
  }

  function disable() {
    const s = read(), c = planCfg();
    write({ on: false, hour: s.hour, goal: s.goal, planWas: c.on || undefined });
    if (c.on) window.JustDoPlan.setRemind(Object.assign({}, c, { on: false }));
    return queue(() => (s.endpoint ? rpc('push_delete', { p_endpoint: s.endpoint }).catch(() => {}) : Promise.resolve())
      .then(() => (supported() ? registration().then((reg) => reg.pushManager.getSubscription())
        .then((sub) => (sub ? sub.unsubscribe() : null)).catch(() => null) : null)))
      .then(changed);
  }

  /* Plus de compte ici (compte.js) : l'appareil est detache du compte, puis
     ses propres rappels repartent, sans les titres. */
  function unlink() {
    forgetSent();
    if (read().on) sync(true).then(() => sendPlan(), () => {});
  }

  /* une vraie notification, envoyee par le serveur dans la minute */
  function test() {
    return sync(true).then((ok) => {
      if (!ok) throw new Error('off');
      return rpc('push_test', { p_endpoint: read().endpoint });
    }).then((r) => r.json()).then((ok) => { if (ok !== true) throw new Error('net'); });
  }
  function testHint() {
    const L = T(), ua = navigator.userAgent;
    return isIOS() ? L.noIos : isAndroid() ? L.noAndroid : /windows/i.test(ua) ? L.noWin
      : /macintosh/i.test(ua) ? L.noMac : L.noOther;
  }

  /* ---------- Carte des parametres ---------- */
  const hourOpts = (list, cur) => '<option value="off"' + (cur === null ? ' selected' : '') + '>' + esc(T().none) +
    '</option>' + list.map((h) => '<option value="' + h + '"' + (h === cur ? ' selected' : '') + '>' + h + ' h</option>').join('');
  function planText() {
    const L = T(), c = planCfg();
    if (!c.on) return L.planOff;
    return c.lead ? L.planLead.replace('{n}', c.lead) : L.planAt;
  }
  function cardHTML() {
    const L = T();
    const s = read();
    const iosBlock = isIOS() && !standalone();
    const insecure = !window.isSecureContext && !iosBlock;
    const row = (lab, sub, ctl) => '<div class="nt-line"><span class="nt-lab"><b>' + esc(lab) + '</b>' +
      (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + ctl + '</div>';
    return '<div class="st-card nt-card"><div class="st-perf-row"><div>' +
      '<div class="st-title">' + esc(L.title) + '</div>' +
      '<p class="st-desc">' + esc(L.desc) + '</p></div>' +
      (iosBlock || insecure ? '' : s.on ? '<span class="nt-state">' + esc(L.on) + '</span>'
        : '<button type="button" id="nt-btn" class="primary nt-go">' + esc(L.off) + '</button>') + '</div>' +
      (iosBlock ? '<div class="nt-ios"><b>' + esc(GX[lg()].ios.intro) + '</b><p>' + esc(GX[lg()].ios.steps.join(' ')) + '</p></div>' : '') +
      (insecure ? '<div class="nt-ios"><p>' + esc(GX[lg()].insecure.intro) + '</p></div>' : '') +
      (s.on && !iosBlock && !allowed() ? '<div class="nt-ios nt-warn"><p>' + esc(L.blocked) + '</p>' +
        '<button type="button" class="ghost" id="nt-fix">' + esc(L.fix) + '</button></div>' : '') +
      (s.on ? '<div class="nt-lines">' +
        row(L.plan, planText(), '<button type="button" class="ghost" id="nt-plan">' + esc(L.planSet) + '</button>') +
        row(L.goal, '', '<select id="nt-goal" aria-label="' + esc(L.goal) + '">' + hourOpts(GOAL_HOURS, goalOf(s)) + '</select>') +
        row(L.hour, '', '<select id="nt-hour" aria-label="' + esc(L.hour) + '">' + hourOpts(HOURS, hourOf(s)) + '</select>') +
        /* montre seulement quand le serveur a dit ou en est le reglage */
        '<div id="nt-ami-l" hidden>' + row(L.ami, L.amiSub, '<select id="nt-ami" aria-label="' + esc(L.ami) + '"><option value="1">' +
          esc(L.yes) + '</option><option value="">' + esc(L.no) + '</option></select>') + '</div>' +
        '</div><div class="nt-row"><button type="button" class="ghost" id="nt-test">' + esc(L.test) + '</button>' +
        '<button type="button" class="ghost" id="nt-off">' + esc(L.turnOff) + '</button></div>' +
        '<p class="nt-note">' + esc(L.device) + '</p>' : '') +
      '<p class="nt-msg" role="status" hidden></p></div>';
  }
  function bind(box, again) {
    const L = T();
    const q = (sel) => box.querySelector(sel);
    const say = (t) => {
      const m = document.querySelector('#settings-view .nt-msg') || q('.nt-msg');
      if (m) { m.textContent = t; m.hidden = !t; }
    };
    const btn = q('#nt-btn');
    if (btn) {
      btn.onclick = () => {
        btn.disabled = true;
        turnOn((t) => { again(); setTimeout(() => say(t), 0); })
          .then((ok) => { if (!ok) btn.disabled = false; });
      };
    }
    const hourSel = (sel, key) => {
      const el = q(sel);
      if (el) el.onchange = () => set(key, el.value === 'off' ? null : +el.value);
    };
    hourSel('#nt-hour', 'hour');
    hourSel('#nt-goal', 'goal');
    const am = q('#nt-ami');
    if (am && uid()) {
      const ask = (on) => rpc('fr_nudge_on', { p_on: on }).then((r) => r.json());
      let cur = '1';
      ask(null).then((on) => { am.value = cur = on ? '1' : ''; q('#nt-ami-l').hidden = false; }, () => { /* hors ligne */ });
      am.onchange = () => {
        am.disabled = true;
        ask(!!am.value).then((on) => { cur = on ? '1' : ''; say(''); }, () => say(L.amiKo))
          .then(() => { am.value = cur; am.disabled = false; });
      };
    }
    const pb = q('#nt-plan');
    if (pb) pb.onclick = () => window.JustDoPlan.openRemind();
    const fx = q('#nt-fix');
    if (fx) fx.onclick = () => guide(need() || 'default', again);
    const tb = q('#nt-test');
    if (tb) {
      tb.onclick = () => {
        tb.disabled = true;
        say(L.testGo);
        test().then(() => say(L.testOk + ' ' + testHint()), () => say(L.fail))
          .then(() => { tb.disabled = false; });
      };
    }
    const off = q('#nt-off');
    if (off) off.onclick = () => { off.disabled = true; disable().then(again, again); };
  }
  /* heure du soir ou du matin (null = desactive) */
  function set(key, v) {
    const s = read();
    s[key] = v;
    write(s);
    return changed();
  }
  /* rappels du planning regles ailleurs : la carte ouverte se met a jour */
  document.addEventListener('justdo:remind', () => {
    const p = document.querySelector('#settings-view .nt-card #nt-plan');
    const small = p && p.parentNode.querySelector('small');
    if (small) small.textContent = planText();
  });

  document.addEventListener('justdo:entry', ping);
  document.addEventListener('justdo:action', ping);
  document.addEventListener('justdo:synced', ping);
  window.addEventListener('load', () => setTimeout(() => { if (!window.JustDoSyncPending) ping(); }, 5000));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ping();
    else if (planT) sendPlan(true);
  });

  /* ---------- Le rappel « Active les rappels » + guide pas a pas ----------
     Une carte sur l'accueil (la moins prioritaire), une fois que
     l'utilisateur a commence (serie de 2 jours ou plus). « Plus tard » la
     cache 7 jours. Le bouton fait le plus simple possible :
     - si tout est pret : un seul toucher, le navigateur demande la permission ;
     - sinon : un guide adapte a SON navigateur, etape par etape. */
  const K_LATER = 'justdo-notif-later';
  const GX = {
    fr: {
      cardT: 'Active les rappels', cardS: 'Ce que tu as à faire, au bon moment, même quand Just do est fermé. Tu choisis lesquels.',
      go: 'Activer', later: 'Plus tard', ok: 'OK', retry: 'Réessayer',
      gT: 'Activer les rappels',
      ios: { intro: 'Sur iPhone, les rappels marchent seulement quand Just do est installé sur ton écran d\'accueil.',
        steps: ['En bas de Safari, touche le bouton Partager (le carré avec une flèche).',
          'Choisis « Sur l\'écran d\'accueil », puis « Ajouter ».',
          'Ouvre Just do avec la nouvelle icône et touche à nouveau « Activer ».'] },
      brave: { intro: 'Brave bloque les rappels par défaut. Un réglage suffit :',
        steps: ['Touche « Copier l\'adresse » ci-dessous, puis colle-la dans la barre d\'adresse de Brave.',
          'Active « Utiliser les services Google pour la messagerie push ».',
          'Relance Brave, reviens ici et touche « Réessayer ».'] },
      braveAndroid: { intro: 'Brave sur Android ne peut pas envoyer de rappels. Utilise Chrome pour ça :',
        steps: ['Ouvre metalknight00.github.io/just-do dans Chrome.',
          'Menu ⋮ en haut à droite, puis « Installer l\'application ».',
          'Ouvre Just do depuis l\'icône et touche « Activer ».'] },
      denied: { intro: 'Tu as refusé les rappels pour Just do. Pour les autoriser :',
        android: ['Touche le cadenas à gauche de l\'adresse.', 'Touche « Autorisations », puis « Notifications ».',
          'Choisis « Autoriser », puis touche « Réessayer ».'],
        ios: ['Ouvre l\'app Réglages de l\'iPhone.', 'Touche « Notifications », puis « Just do ».',
          'Active « Autoriser les notifications ».'],
        desk: ['Clique sur le cadenas à gauche de l\'adresse.', 'À « Notifications », choisis « Autoriser ».',
          'Clique sur « Réessayer ».'] },
      insecure: { intro: 'Tu es sur une adresse de test (http). Les navigateurs n\'y autorisent pas les rappels : ils marcheront sur la vraie adresse de Just do (https).', steps: [] },
      unsupported: { intro: 'Ce navigateur ne gère pas les rappels. Ouvre Just do dans Chrome (Android, ordinateur) ou dans Safari (iPhone).', steps: [] },
      default: { intro: 'Ton navigateur te demande si Just do peut t\'envoyer des notifications : réessaie, puis touche « Autoriser ».', steps: [] },
      opera: { intro: 'Le service de notifications d\'Opera n\'a pas répondu. Certaines versions d\'Opera ont ce problème :',
        steps: ['Mets Opera à jour, puis relance-le.',
          'Reviens ici et touche « Réessayer ».',
          'Toujours rien ? Ouvre Just do dans Chrome ou Edge et active les rappels là-bas.'] },
      net: { intro: 'Le serveur des rappels n\'a pas répondu. Vérifie ta connexion et réessaie dans un moment.', steps: [] },
      broken: { intro: 'Le service de rappels de ton navigateur n\'a pas répondu. Vérifie ta connexion et réessaie dans un moment. Si ça ne marche toujours pas, essaie avec Chrome ou Edge.', steps: [] },
      copy: 'Copier l\'adresse', copied: 'Adresse copiée'
    },
    en: {
      cardT: 'Turn on reminders', cardS: 'What you have to do, at the right time, even when Just do is closed. You choose which ones.',
      go: 'Turn on', later: 'Later', ok: 'OK', retry: 'Try again',
      gT: 'Turn on reminders',
      ios: { intro: 'On iPhone, reminders only work when Just do is installed on your Home Screen.',
        steps: ['At the bottom of Safari, tap the Share button (the square with an arrow).',
          'Choose "Add to Home Screen", then "Add".',
          'Open Just do with the new icon and tap "Turn on" again.'] },
      brave: { intro: 'Brave blocks reminders by default. One setting is enough:',
        steps: ['Tap "Copy the address" below, then paste it in Brave\'s address bar.',
          'Turn on "Use Google services for push messaging".',
          'Restart Brave, come back here and tap "Try again".'] },
      braveAndroid: { intro: 'Brave on Android cannot send reminders. Use Chrome for that:',
        steps: ['Open metalknight00.github.io/just-do in Chrome.',
          'Menu ⋮ at the top right, then "Install app".',
          'Open Just do from the icon and tap "Turn on".'] },
      denied: { intro: 'You blocked reminders for Just do. To allow them:',
        android: ['Tap the lock left of the address.', 'Tap "Permissions", then "Notifications".',
          'Choose "Allow", then tap "Try again".'],
        ios: ['Open the iPhone Settings app.', 'Tap "Notifications", then "Just do".',
          'Turn on "Allow Notifications".'],
        desk: ['Click the lock left of the address.', 'Next to "Notifications", choose "Allow".',
          'Click "Try again".'] },
      insecure: { intro: 'You are on a test address (http). Browsers do not allow reminders there: they will work on the real Just do address (https).', steps: [] },
      unsupported: { intro: 'This browser does not support reminders. Open Just do in Chrome (Android, computer) or Safari (iPhone).', steps: [] },
      default: { intro: 'Your browser is asking whether Just do can send you notifications: try again, then tap "Allow".', steps: [] },
      opera: { intro: 'Opera\'s notification service did not answer. Some versions of Opera have this problem:',
        steps: ['Update Opera, then restart it.',
          'Come back here and tap "Try again".',
          'Still nothing? Open Just do in Chrome or Edge and turn reminders on there.'] },
      net: { intro: 'The reminder server did not answer. Check your connection and try again in a moment.', steps: [] },
      broken: { intro: 'Your browser\'s reminder service did not answer. Check your connection and try again in a moment. If it still fails, try Chrome or Edge.', steps: [] },
      copy: 'Copy the address', copied: 'Address copied'
    }
  };
  const G = () => GX[lg()];

  /* l'etat a resoudre en premier (null = un toucher suffit) */
  function need() {
    const b = blocker();
    if (b) return b;
    if (Notification.permission === 'denied') return 'denied';
    return null;
  }
  function guideOf(r) {
    const g = G();
    if (r === 'denied') {
      const d = g.denied;
      return { intro: d.intro, steps: isIOS() ? d.ios : isAndroid() ? d.android : d.desk };
    }
    return g[r] || g.broken;
  }

  /* pas a pas pour la raison r (voir activate) ; after(texte) une fois les
     rappels actives */
  function guide(r, after) {
    const g = G();
    let dlg = document.getElementById('nt-dlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'nt-dlg';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    const gd = guideOf(r);
    const steps = gd.steps || [];
    const canRetry = ['brave', 'denied', 'default', 'opera', 'net', 'broken'].indexOf(r) >= 0;
    dlg.innerHTML = '<div class="dlg-in nt-guide"><div class="dlg-head"><h3>' + esc(g.gT) + '</h3></div>' +
      '<p class="nt-intro">' + esc(gd.intro) + '</p>' +
      (steps.length ? '<ol class="nt-steps">' + steps.map((x, i) => '<li><span>' + (i + 1) + '</span><p>' + esc(x) +
        '</p></li>').join('') + '</ol>' : '') + (r === 'brave' ? '<button type="button" class="ghost nt-copy" data-copy>' + esc(g.copy) + '</button>' : '') +
      '<div class="dlg-actions"><span class="sp"></span>' +
      (canRetry ? '<button type="button" class="ghost" data-x>' + esc(g.later) + '</button>' +
        '<button type="button" class="primary" data-retry>' + esc(g.retry) + '</button>'
        : '<button type="button" class="primary" data-x>' + esc(g.ok) + '</button>') + '</div></div>';
    const cp = dlg.querySelector('[data-copy]');
    if (cp) {
      cp.onclick = () => {
        const done = () => { cp.textContent = g.copied; };
        if (navigator.clipboard) navigator.clipboard.writeText('brave://settings/privacy').then(done, done);
      };
    }
    const x = dlg.querySelector('[data-x]');
    if (x) x.onclick = () => dlg.close();
    const re = dlg.querySelector('[data-retry]');
    if (re) {
      re.onclick = () => {
        dlg.close();
        turnOn(after);
      };
    }
    dlg.showModal();
  }

  /* LE bouton « Activer », partout : un toucher, ou le guide. Les rappels du
     planning s'allument avec, sauf s'ils ont ete eteints expres. */
  function turnOn(after) {
    const p = window.JustDoPlan;
    const withPlan = !!(p && p.setRemind) && (!localStorage.getItem(K_PLAN) || !!read().planWas);
    return activate({ planWas: undefined }).then((x) => {
      if (!x.ok) { guide(x.why, after); return false; }
      if (withPlan) p.setRemind(Object.assign({}, p.remindCfg(), { on: true }));
      if (after) after(T().done);
      return true;
    });
  }

  /* la carte de l'accueil : seulement si elle peut servir */
  function shouldPrompt() {
    if (read().on) return false;
    if (!window.isSecureContext && !(isIOS() && !standalone())) return false;
    if (Date.now() - (parseInt(localStorage.getItem(K_LATER), 10) || 0) < 7 * 86400000) return false;
    let r = null;
    try { r = window.JustDoSerie && window.JustDoSerie.get(); } catch (e) { r = null; }
    return !!r && r.count >= 2;
  }
  function homeCardHTML() {
    if (!shouldPrompt()) return '';
    const g = G();
    return '<div class="hm-cd nt-cd"><div class="hm-cd-h"><span class="hm-cd-i">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>' +
      '</span><b>' + esc(g.cardT) + '</b></div><p>' + esc(g.cardS) + '</p><div class="hm-cd-acts">' +
      '<button type="button" class="hm-cd-b" data-notif="on">' + esc(g.go) + '</button>' +
      '<button type="button" class="hm-cd-b alt" data-notif="later">' + esc(g.later) + '</button></div></div>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-notif]');
    if (!b) return;
    const card = b.closest('.nt-cd');
    if (b.getAttribute('data-notif') === 'later') {
      try { localStorage.setItem(K_LATER, String(Date.now())); } catch (x) { /* ignore */ }
      if (card) card.remove();
      return;
    }
    turnOn((msg) => {
      if (card && read().on) {
        card.innerHTML = '<div class="hm-cd-h"><b>' + esc(msg) + '</b></div>';
        setTimeout(() => card.remove(), 3000);
      }
    });
  });

  window.JustDoNotif = {
    cardHTML: cardHTML, bind: bind, on: live, timer: timer,
    homeCardHTML: homeCardHTML, turnOn: turnOn, guide: guide,
    /* rappels du planning (planning.js) */
    activate: activate, changed: changed, plan: plan, wantsPlan: wantsPlan,
    shown: shown, test: test, testHint: testHint, blocker: blocker,
    goal: () => goalOf(read()), goalOpts: () => hourOpts(GOAL_HOURS, goalOf(read())),
    set: set,
    /* deconnexion (compte.js) */
    unlink: unlink
  };
})();
