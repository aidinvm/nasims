import { NextRequest, NextResponse } from "next/server";
import { getStoreAsync, saveStoreAsync } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET?.trim();
  const isVercelCron = req.headers.get("x-vercel-cron") === "1";

  if (cronSecret) {
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === "production" && !isVercelCron) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const store = await getStoreAsync();
  const targetDrop =
    store.drops.find((d) => d.id === store.active_drop_id) || store.drop;
  const now = Date.now();
  const opensAt = new Date(targetDrop.drop_opens_at).getTime();
  const closesAt = new Date(targetDrop.drop_closes_at).getTime();
  let transitioned: string | null = null;

  if (targetDrop.status === "WAITLIST" && now >= opensAt && now < closesAt) {
    targetDrop.status = "LIVE";
    store.drop = targetDrop;
    transitioned = "WAITLIST -> LIVE";
    const stamp = new Date().toISOString();
    store.waitlist.forEach((w) => {
      if (w.status === "ACTIVE") w.last_notified_at = stamp;
    });
    await saveStoreAsync(store);
  } else if (targetDrop.status === "LIVE" && now >= closesAt) {
    targetDrop.status = "CLOSED";
    store.drop = targetDrop;
    transitioned = "LIVE -> CLOSED";
    await saveStoreAsync(store);
  }

  return NextResponse.json({
    ok: true,
    checkedAt: new Date(now).toISOString(),
    dropStatus: targetDrop.status,
    transitioned,
  });
}
