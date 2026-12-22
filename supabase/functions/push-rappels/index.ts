// Just do - push-rappels : envoie les rappels du soir et le bilan du dimanche.
// Appelee toutes les heures par pg_cron (voir supabase/rappels-cron.sql),
// avec un secret range dans le coffre (Vault) de Supabase.
// Les cles VAPID sont creees ici la premiere fois, puis rangees dans le
// coffre : aucune cle a copier a la main, aucune dans le depot.
// SUPABASE_URL et la cle secrete du projet sont fournies par Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://metalknight00.github.io/just-do/";

type Row = {
  endpoint: string; p256dh: string; auth: string; lang: string;
  streak: number; kind: "serie" | "bilan" | "voeu" | "focus" | "brk"; local_day: string;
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

function message(r: Row) {
  const en = r.lang === "en";
  if (r.kind === "focus") {
    return {
      kind: "focus", title: en ? "Focus done. Take a break!" : "Focus terminé. Pause !",
      body: en ? "Well done. Breathe, stretch, drink some water." : "Bien joué. Respire, étire-toi, bois un peu d'eau.",
      tag: "justdo-pomo", url: "./#pomo",
    };
  }
  if (r.kind === "brk") {
    return {
      kind: "brk", title: en ? "Break's over. Back to work!" : "Pause finie. Au travail !",
      body: en ? "Your next focus is waiting for you." : "Ton prochain focus t'attend.",
      tag: "justdo-pomo", url: "./#pomo",
    };
  }
  if (r.kind === "voeu") {
    // le texte de l'objectif est ajouté par le téléphone (jamais stocké sur le serveur)
    return {
      kind: "voeu", title: en ? "Remember why you do it" : "Rappelle-toi pourquoi tu le fais",
      body: en ? "Today, one action counts. Open Just do." : "Aujourd'hui, une action compte. Ouvre Just do.",
      tag: "justdo-voeu", url: "./#home",
    };
  }
  if (r.kind === "bilan") {
    return {
      title: en ? "Your weekly recap is ready" : "Ton bilan de la semaine est prêt",
      body: en ? "See how your week went, and set the tone for the next one."
        : "Regarde ta semaine, et donne le ton à la suivante.",
      tag: "justdo-bilan", url: "./#prog",
    };
  }
  const n = r.streak;
  return {
    title: en ? `Your ${n}-day streak is waiting` : `Ta série de ${n} jours t'attend`,
    body: en ? "One action before midnight is enough: log a habit or start a focus."
      : "Une action avant minuit suffit : note une habitude ou lance un focus.",
    tag: "justdo-serie", url: "./#home",
  };
}

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // seul l'appel horaire (qui connait le secret du coffre) passe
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

  // essai sans rien envoyer : chiffrement du message + signature VAPID,
  // avec un faux abonnement
  if (body && body.selftest) {
    try {
      const kp = await crypto.subtle.generateKey(
        { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"],
      ) as CryptoKeyPair;
      const p256dh = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey)));
      const auth = b64url(crypto.getRandomValues(new Uint8Array(16)));
      const d = webpush.generateRequestDetails(
        { endpoint: "https://fcm.googleapis.com/fcm/send/essai", keys: { p256dh, auth } },
        JSON.stringify({ title: "Just do", body: "essai" }),
        { TTL: 60 },
      );
      return json({
        selftest: "ok", created,
        headers: Object.keys(d.headers || {}),
        bytes: d.body ? (d.body as Uint8Array).length : 0,
      });
    } catch (e) {
      return json({ selftest: "fail", created, error: String((e as Error)?.message ?? e) }, 500);
    }
  }

  const { data, error } = await sb.rpc("push_due");
  if (error) return json({ error: error.message }, 500);

  const rows = (data ?? []) as Row[];
  let sent = 0, gone = 0, failed = 0;
  for (const r of rows) {
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify(message(r)),
        r.kind === "focus" || r.kind === "brk"
          ? { TTL: 300, urgency: "high" }
          : { TTL: 4 * 3600, urgency: "normal" },
      );
      sent++;
      const upd: Record<string, unknown> = { fails: 0 };
      if (r.kind === "bilan") upd.last_bilan = r.local_day;
      else if (r.kind === "serie") upd.last_sent = r.local_day;
      else if (r.kind === "voeu") upd.last_goal = r.local_day;
      else { upd.timer_end = null; upd.timer_kind = null; }
      await sb.from("push_subs").update(upd).eq("endpoint", r.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        gone++;
        await sb.from("push_subs").delete().eq("endpoint", r.endpoint);
      } else {
        failed++;
        const { data: cur } = await sb.from("push_subs").select("fails").eq("endpoint", r.endpoint).maybeSingle();
        await sb.from("push_subs").update({ fails: ((cur?.fails as number) ?? 0) + 1 }).eq("endpoint", r.endpoint);
      }
    }
  }
  return json({ due: rows.length, sent, gone, failed, created });
});
