/* ==========================================================================
   Just do - presence.js (v1.14.0) : l'appli est-elle restee ouverte ?
   Sur ordinateur, fermer l'appli (la croix rouge) met le focus en pause.
   C'est pomodoro.js qui le fait ; ce fichier lui dit seulement si l'appli a
   ete fermee, et quand. Pour ca, tant que le minuteur tourne, la fenetre
   laisse un signe de vie toutes les 15 secondes, et un dernier en partant.
   Il reste dans la memoire du navigateur, sur l'appareil.
   Telephone et tablette : rien ne change, le minuteur continue appli fermee
   (on ferme une appli de telephone sans y penser, en verrouillant l'ecran).
   ========================================================================== */
(function () {
  'use strict';

  var K = 'justdo-pomo-vu';      /* { at, id, out, lien } */
  var KO = 'justdo-onglet';      /* numero de cette fenetre */
  var PAS = 15000;
  var VITE = 30000;              /* page rechargee, ou aller-retour rapide */
  var LIEN = 30 * 60000;         /* parti lire une autre page du site */
  var PERDU = 150000;            /* plus de signe de vie : PC eteint, plantage */

  var ua = navigator.userAgent;
  var tel = /Android|iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);

  /* sessionStorage : garde en rechargeant la page, neuf dans une fenetre neuve */
  var moi = Math.random().toString(36).slice(2, 10);
  try {
    moi = sessionStorage.getItem(KO) || moi;
    sessionStorage.setItem(KO, moi);
  } catch (e) { /* bloque : cette fenetre garde son numero en memoire */ }

  var dernier = 0;               /* dernier signe ecrit par cette fenetre */
  var clic = 0;                  /* lien vers une autre page du site */
  var qui = null;                /* le minuteur (suit) */

  function lis() {
    try { return JSON.parse(localStorage.getItem(K)); } catch (e) { return null; }
  }
  function ecris(o) {
    o.at = Date.now();
    o.id = moi;
    try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* plein */ }
  }

  /* appele a chaque battement du minuteur ; « force » : il vient de partir */
  function signe(force) {
    if (tel) return;
    var n = Date.now();
    if (!force && n >= dernier && n - dernier < PAS) return;
    dernier = n;
    ecris({});
  }

  /* 0 : l'appli est restee ouverte (ou on n'en sait rien). Sinon, l'heure a
     laquelle elle a ete fermee. */
  function fermee() {
    /* onglet endormi par le navigateur pour gagner de la memoire : personne
       n'a rien ferme */
    if (tel || document.wasDiscarded) return 0;
    var v = lis();
    if (!v || !(v.at > 0)) return 0;
    var ecart = Date.now() - v.at;
    if (ecart < 0) return 0;
    if (v.lien) return ecart < LIEN ? 0 : v.at;
    if (v.out) return v.id === moi && ecart < VITE ? 0 : v.at;
    return ecart > PERDU ? v.at : 0;
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && a.origin === location.origin && a.pathname !== location.pathname &&
      (!a.target || a.target === '_self') && !a.hasAttribute('download')) clic = Date.now();
  }, true);

  window.addEventListener('pagehide', function () {
    if (tel || !qui || !qui.tourne()) return;
    var lien = Date.now() - clic < 2000;
    ecris(lien ? { lien: 1 } : { out: 1 });
    if (!lien) qui.parti();
  });

  /* retour en arriere : la page revient telle qu'elle etait */
  window.addEventListener('pageshow', function (e) {
    if (tel || !e.persisted || !qui || !qui.tourne()) return;
    var f = fermee();
    if (!f) signe(true);
    qui.revenu(f);
  });

  /* une autre fenetre de l'appli se ferme, mais le minuteur tourne aussi ici :
     le prochain battement le dit */
  window.addEventListener('storage', function (e) {
    if (e.key === K) dernier = 0;
  });

  window.JustDoPresence = {
    id: moi,
    signe: signe,
    fermee: fermee,
    /* o.tourne() : le minuteur est-il en marche ? o.parti() : on ferme.
       o.revenu(heure de fermeture ou 0) : la page est revenue. */
    suit: function (o) { qui = o; }
  };
})();
