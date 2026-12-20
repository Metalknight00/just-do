// Just do - push-rappels : rappels du soir, bilan du dimanche, objectif du jour
// et fin du minuteur Pomodoro (v1.7.0).
// Appelee toutes les 30 secondes par pg_cron (voir supabase/rappels-cron.exemple.sql).
// Secrets a definir dans Supabase (Edge Functions > Secrets) :
//   VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT, CRON_SECRET
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

type Row = {
  endpoint: string; p256dh: string; auth: string; lang: string;
  streak: number; kind: "serie" | "bilan" | "voeu" | "focus" | "brk"; local_day: string;
};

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

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("unauthorized", { status: 401 });
  }
  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT") ?? "https://road-to-x.github.io/just-do/",
    Deno.env.get("VAPID_PUBLIC")!,
    Deno.env.get("VAPID_PRIVATE")!,
  );
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await sb.rpc("push_due");
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });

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
  return new Response(JSON.stringify({ due: rows.length, sent, gone, failed }), {
    headers: { "Content-Type": "application/json" },
  });
});
