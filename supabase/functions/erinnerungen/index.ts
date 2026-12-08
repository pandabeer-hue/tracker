// Edge Function „erinnerungen“
// Wird von Supabase Cron jede Minute aufgerufen. Holt die fälligen Erinnerungen
// aus der Datenbank und verschickt sie als Push-Nachricht an die angemeldeten Geräte.
//
// Benötigte Secrets (in Supabase unter Edge Functions → Secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_GEHEIMNIS
// SUPABASE_DB_URL stellt Supabase automatisch bereit.

import postgres from 'npm:postgres@3.4.5';
import webpush from 'npm:web-push@3.6.7';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { prepare: false });

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT')!,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

Deno.serve(async (anfrage) => {
  // Nur der Zeitplan (Cron) mit dem richtigen Geheimnis darf diese Funktion auslösen
  const geheimnis = Deno.env.get('CRON_GEHEIMNIS');
  if (!geheimnis || anfrage.headers.get('x-cron-geheimnis') !== geheimnis) {
    return new Response('Nicht erlaubt', { status: 401 });
  }

  // Fällige Nachrichten holen (die Datenbank merkt sich dabei, dass sie verschickt sind)
  const nachrichten = await sql`select * from intern.faellige_erinnerungen()`;

  let gesendet = 0;
  for (const n of nachrichten) {
    const abos = await sql`
      select id, endpoint, p256dh, auth from public.push_abos where user_id = ${n.empfaenger}`;
    for (const abo of abos) {
      try {
        await webpush.sendNotification(
          { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
          JSON.stringify({ titel: n.ueberschrift, text: n.nachricht }),
          { TTL: 3600 }, // bis zu 1 Stunde zustellen, falls das iPhone offline ist
        );
        gesendet++;
      } catch (fehler) {
        // Gerät nicht mehr erreichbar (z. B. App gelöscht) → Abo entfernen
        if (fehler.statusCode === 404 || fehler.statusCode === 410) {
          await sql`delete from public.push_abos where id = ${abo.id}`;
        } else {
          console.error('Senden fehlgeschlagen:', fehler.statusCode, fehler.body ?? fehler.message);
        }
      }
    }
  }

  return Response.json({ nachrichten: nachrichten.length, gesendet });
});
