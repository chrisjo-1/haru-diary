import webpush from "web-push";
import { db } from "@/lib/db";

// 알림을 허용한 모든 기기에 푸시를 보낸다. 더 이상 받을 수 없는 기기는 목록에서 지운다.
export async function sendToAll(payload: { title: string; body: string; url?: string }) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw new Error("푸시 키가 설정되지 않았습니다.");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  const sql = db();
  const subs = await sql`select endpoint, p256dh, auth from push_subscriptions`;
  const data = JSON.stringify({ ...payload, url: payload.url || "/" });
  let sent = 0, removed = 0, failed = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint as string, keys: { p256dh: s.p256dh as string, auth: s.auth as string } }, data, { TTL: 60 * 60 * 24 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await sql`delete from push_subscriptions where endpoint = ${s.endpoint}`;
          removed++;
        } else failed++;
      }
    })
  );
  return { total: subs.length, sent, removed, failed };
}
