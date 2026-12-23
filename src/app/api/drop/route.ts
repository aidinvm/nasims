import { NextResponse } from "next/server";
import { getStoreAsync } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = await getStoreAsync();
  const activeSlots = store.slots.filter(
    (s) => s.drop_id === store.active_drop_id && s.tier === "KITCHEN_PICKUP" && !s.is_hidden
  );
  const pool =
    activeSlots.length > 0
      ? activeSlots
      : store.slots.filter((s) => s.tier === "KITCHEN_PICKUP" && !s.is_hidden);

  const remainingMainBoxes = store.menu
    .filter((m) => m.category === "MAIN_BOX" && m.is_active)
    .reduce((sum, m) => sum + Math.max(0, m.initial_cap - m.sold_qty), 0);

  return NextResponse.json({
    drop: store.drop,
    menu: store.menu.filter((m) => m.is_active).sort((a, b) => a.sort_order - b.sort_order),
    slots: pool,
    remainingMainBoxes,
    waitlistCount: store.waitlist.filter((w) => w.status === "ACTIVE").length,
  });
}
