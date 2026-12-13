import { NextRequest, NextResponse } from "next/server";
import { getStoreAsync, saveStoreAsync } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron trigger" }, { status: 401 });
  }

  const store = await getStoreAsync();
  const now = Date.now();
  const opensAt = new Date(store.drop.drop_opens_at).getTime();
  const closesAt = new Date(store.drop.drop_closes_at).getTime();
  let transitioned: string | null = null;

  if (store.drop.status === "WAITLIST" && now >= opensAt && now < closesAt) {
    store.drop.status = "LIVE";
    transitioned = "WAITLIST -> LIVE";
    const stamp = new Date().toISOString();
    store.waitlist.forEach((w) => {
      if (w.status === "ACTIVE") w.last_notified_at = stamp;
    });
    await saveStoreAsync(store);
  } else if (store.drop.status === "LIVE" && now >= closesAt) {
    store.drop.status = "CLOSED";
    transitioned = "LIVE -> CLOSED";
    await saveStoreAsync(store);
  }

  return NextResponse.json({
    ok: true,
    checkedAt: new Date(now).toISOString(),
    dropStatus: store.drop.status,
    transitioned,
  });
}
