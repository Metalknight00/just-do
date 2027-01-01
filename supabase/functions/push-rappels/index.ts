// Just do - push-rappels : envoie les notifications (v1.8.0) : rappels du
// planning, programme du matin, fin du minuteur Pomodoro, rappel du soir,
// bilan du dimanche, et un ami qui motive ou felicite (supabase/motiver.sql).
// Appelee par pg_cron, qui regarde toutes les 30 secondes s'il y a quelque
// chose a envoyer (voir supabase/rappels-cron.sql), avec un secret range
// dans le coffre (Vault) de Supabase.
// Les cles VAPID sont creees ici la premiere fois, puis rangees dans le
// coffre : aucune cle a copier a la main, aucune dans le depot.
// SUPABASE_URL et la cle secrete du projet sont fournies par Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://metalknight00.github.io/just-do/";
const PARALLEL = 20;

type Row = {
  endpoint: string; p256dh: string; auth: string; lang: string;
  streak: number; fails: number;
  kind: "plan" | "voeu" | "focus" | "brk" | "serie" | "bilan" | "test" | "ami";
  key: string | null; at: string | null; ends: string | null;
  type: string | null; title: string | null; info: string | null;
};

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* paire de cles VAPID (P-256) : publique 65 octets, privee 32 octets */
async function newVapidKeys() {
  const kp = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"],
  ) as CryptoKeyPair;
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  return { pub: b64url(raw), priv: String(jwk.d) };
}

/* cle secrete du projet (nouveau format), sinon l'ancienne cle service */
function serviceKey(): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (keys && typeof keys.default === "string" && keys.default) return keys.default;
  } catch (_) { /* ancien format */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

/* Contenu de la notification. sw.js le complete avec ce qui reste sur
   l'appareil : le voeu, et le titre du creneau pour qui n'a pas de compte. */
function message(r: Row) {
  const en = r.lang === "en";
  const base = { kind: r.kind, lang: r.lang };
  switch (r.kind) {
    case "plan": {
      const at = Date.parse(r.at ?? "");
      const mins = Math.round((at - Date.now()) / 60000);
      return {
        ...base, key: r.key, at, end: r.ends ? Date.parse(r.ends) : null,
        name: r.title, room: r.info, focus: r.type === "prod",
        title: r.title || (en ? "Your plan" : "Ton planning"),
        body: mins >= 1 ? (en ? `In ${mins} min` : `Dans ${mins} min`)
          : (en ? "It's time" : "C'est l'heure"),
        tag: "justdo-plan-" + r.key, url: "./#plan",
      };
    }
    case "voeu":
      return {
        ...base, day: r.title,
        title: r.title ? (en ? "Your day" : "Ton programme du jour")
          : (en ? "Remember why you do it" : "Rappelle-toi pourquoi tu le fais"),
        body: r.title || (en ? "Today, one action counts. Open Just do."
          : "Aujourd'hui, une action compte. Ouvre Just do."),
        tag: "justdo-voeu", url: "./#home",
      };
    case "focus":
      return {
        ...base, title: en ? "Focus done. Take a break!" : "Focus terminé. Pause !",
        body: en ? "Well done. Breathe, stretch, drink some water."
          : "Bien joué. Respire, étire-toi, bois un peu d'eau.",
        tag: "justdo-pomo", url: "./#pomo",
      };
    case "brk":
      return {
        ...base, title: en ? "Break's over. Back to work!" : "Pause finie. Au travail !",
        body: en ? "Your next focus is waiting for you." : "Ton prochain focus t'attend.",
        tag: "justdo-pomo", url: "./#pomo",
      };
    case "bilan":
      return {
        ...base, title: en ? "Your weekly recap is ready" : "Ton bilan de la semaine est prêt",
        body: en ? "See how your week went, and set the tone for the next one."
          : "Regarde ta semaine, et donne le ton à la suivante.",
        tag: "justdo-bilan", url: "./#prog",
      };
    case "ami": {
      const who = r.title || (en ? "A friend" : "Un ami");
      const won = r.type === "bravo";
      const go = en
        ? ["5 minutes is enough for today. Shall we?", "One small action today, and your day counts.",
          "Your week together is waiting for you."]
        : ["5 minutes suffisent pour aujourd'hui. On s'y met ?", "Une petite action, et ta journée compte.",
          "Votre semaine à faire ensemble t'attend."];
      return {
        ...base,
        title: won ? (en ? `${who} says well done!` : `${who} te félicite !`)
          : (en ? `${who} is thinking of you` : `${who} pense à toi`),
        body: won ? (en ? "Your day is done. Keep it up!" : "Ta journée est faite. Continue comme ça !")
          : go[new Date().getUTCDate() % go.length],
        tag: "justdo-ami-" + r.key, url: won ? "./#board" : "./#home",
      };
    }
    case "test":
      return {
        ...base, title: en ? "Reminders work" : "Les rappels marchent",
        body: en ? "This device will get your reminders, even with Just do closed."
          : "Cet appareil recevra tes rappels, même si Just do est fermé.",
        tag: "justdo-test", url: "./#settings",
      };
    default: {
      const n = r.streak;
      return {
        ...base,
        title: en ? `Your ${n}-day streak is waiting`
          : `Ta série de ${n} ${n > 1 ? "jours" : "jour"} t'attend`,
        body: en ? "One action before midnight is enough: log a habit or start a focus."
          : "Une action avant minuit suffit : note une habitude ou lance un focus.",
        tag: "justdo-serie", url: "./#home",
      };
    }
  }
}

/* duree de vie (s) : un rappel a l'heure ne sert plus a rien en retard */
function options(r: Row) {
  if (r.kind === "plan") {
    const left = Math.round((Date.parse(r.at ?? "") - Date.now()) / 1000) + 600;
    return { TTL: Math.max(60, Math.min(1500, left)), urgency: "high" as const };
  }
  if (r.kind === "focus" || r.kind === "brk") return { TTL: 300, urgency: "high" as const };
  if (r.kind === "ami") return { TTL: 3600, urgency: "normal" as const };
  if (r.kind === "test") return { TTL: 600, urgency: "high" as const };
  return { TTL: 4 * 3600, urgency: "normal" as const };
}

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // seul l'appel programme (qui connait le secret du coffre) passe
  const { data: ok, error: okErr } = await sb.rpc("push_cron_ok", {
    p_secret: req.headers.get("x-cron-secret") ?? "",
  });
  if (okErr) return json({ error: "check: " + okErr.message }, 500);
  if (ok !== true) return new Response("unauthorized", { status: 401 });

  // cles VAPID : creees une seule fois, puis lues dans le coffre
  const pick = (d: unknown) => (Array.isArray(d) ? d[0] : d) as { pub?: string; priv?: string } | null;
  const first = await sb.rpc("push_vapid_keys");
  if (first.error) return json({ error: "keys: " + first.error.message }, 500);
  let k = pick(first.data);
  let created = false;
  if (!k || !k.pub || !k.priv) {
    const nk = await newVapidKeys();
    const set = await sb.rpc("push_vapid_set", { p_pub: nk.pub, p_priv: nk.priv });
    if (set.error) return json({ error: "set: " + set.error.message }, 500);
    const again = await sb.rpc("push_vapid_keys");
    k = pick(again.data);
    created = set.data === true;
    if (!k || !k.pub || !k.priv) return json({ error: "vapid" }, 500);
  }
  webpush.setVapidDetails(SITE, k.pub, k.priv);

  let body: { selftest?: boolean } = {};
  try { body = await req.json(); } catch (_) { body = {}; }

  // essai sans rien envoyer : chaque message est chiffre et signe (VAPID),
  // avec un faux abonnement
  if (body && body.selftest) {
    try {
      const kp = await crypto.subtle.generateKey(
        { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
      ) as CryptoKeyPair;
      const p256dh = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)));
      const auth = b64url(crypto.getRandomValues(new Uint8Array(16)));
      const endpoint = "https://fcm.googleapis.com/fcm/send/essai";
      const at = new Date(Date.now() + 600000).toISOString();
      const bytes: Record<string, number> = {};
      for (const kind of ["plan", "voeu", "focus", "brk", "serie", "bilan", "test", "ami"] as Row["kind"][]) {
        const r: Row = {
          endpoint, p256dh, auth, lang: "fr", streak: 3, fails: 0, kind,
          key: "2026-12-22|sg_essai|600", at, ends: null, type: "prod",
          title: kind === "plan" || kind === "voeu" || kind === "ami" ? "é".repeat(400) : null, info: "Salle B12",
        };
        const d = webpush.generateRequestDetails(
          { endpoint, keys: { p256dh, auth } }, JSON.stringify(message(r)), options(r),
        );
        bytes[kind] = d.body ? (d.body as Uint8Array).length : 0;
      }
      return json({ selftest: "ok", created, bytes });
    } catch (e) {
      return json({ selftest: "fail", created, error: String((e as Error)?.message ?? e) }, 500);
    }
  }

  // push_due note tout de suite ces envois comme faits (jamais deux fois)
  const { data, error } = await sb.rpc("push_due");
  if (error) return json({ error: error.message }, 500);

  const rows = (data ?? []) as Row[];
  let sent = 0, gone = 0, failed = 0;
  async function send(r: Row) {
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify(message(r)),
        { ...options(r), timeout: 10000 },
      );
      sent++;
      if (r.fails > 0) await sb.rpc("push_result", { p_endpoint: r.endpoint, p_kind: r.kind, p_ok: true });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        // abonnement supprime par le navigateur
        gone++;
        await sb.from("push_subs").delete().eq("endpoint", r.endpoint);
      } else {
        failed++;
        console.error("envoi", r.kind, new URL(r.endpoint).host, code ?? String((e as Error)?.message ?? e));
        await sb.rpc("push_result", { p_endpoint: r.endpoint, p_kind: r.kind, p_ok: false });
      }
    }
  }
  for (let i = 0; i < rows.length; i += PARALLEL) {
    await Promise.all(rows.slice(i, i + PARALLEL).map(send));
  }
  return json({ due: rows.length, sent, gone, failed, created });
});
