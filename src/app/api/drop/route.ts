import { NextResponse } from "next/server";
import { computeBatchInventory, getStoreAsync } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await getStoreAsync();
  const activeSlots = store.slots.filter(
    (s) => s.drop_id === store.active_drop_id && s.tier === "KITCHEN_PICKUP" && !s.is_hidden
  );
  const legacySlots = store.slots.filter(
    (s) => !s.drop_id && s.tier === "KITCHEN_PICKUP" && !s.is_hidden
  );
  const pool = activeSlots.length > 0 ? activeSlots : legacySlots;

  const inv = computeBatchInventory(store.drop, store.menu);

  return NextResponse.json(
    {
      drop: store.drop,
      menu: store.menu.filter((m) => m.is_active).sort((a, b) => a.sort_order - b.sort_order),
      slots: pool,
      remainingMainBoxes: inv.remainingMainBoxes,
      inventory: inv,
      waitlistCount: store.waitlist.filter((w) => w.status === "ACTIVE").length,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      },
    }
  );
}
