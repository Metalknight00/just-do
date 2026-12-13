// Just do - push-rappels : envoie les rappels du soir et le bilan du dimanche.
// Appelee toutes les heures par pg_cron (voir supabase/rappels-cron.sql).
// Secrets a definir dans Supabase (Edge Functions > Secrets) :
//   VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT, CRON_SECRET
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

type Row = {
  endpoint: string; p256dh: string; auth: string; lang: string;
  streak: number; kind: "serie" | "bilan"; local_day: string;
};

function message(r: Row) {
  const en = r.lang === "en";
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
        { TTL: 4 * 3600, urgency: "normal" },
      );
      sent++;
      const field = r.kind === "bilan" ? "last_bilan" : "last_sent";
      await sb.from("push_subs").update({ [field]: r.local_day, fails: 0 }).eq("endpoint", r.endpoint);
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
