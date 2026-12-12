import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const store = getStore();
  const visibleSlots = store.slots.filter((s) => {
    if (s.tier === "VIP_NW_EXPRESS" && (s.is_hidden || s.booked_count >= s.max_capacity)) {
      return false;
    }
    return true;
  });

  const remainingMainBoxes = store.menu
    .filter((m) => m.category === "MAIN_BOX" && m.is_active)
    .reduce((sum, m) => sum + Math.max(0, m.initial_cap - m.sold_qty), 0);

  return NextResponse.json({
    drop: store.drop,
    menu: store.menu.filter((m) => m.is_active).sort((a, b) => a.sort_order - b.sort_order),
    slots: visibleSlots,
    remainingMainBoxes,
    waitlistCount: store.waitlist.filter((w) => w.status === "ACTIVE").length,
  });
}
