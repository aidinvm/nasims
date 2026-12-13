import { getStoreAsync } from "@/lib/store";
import { LandingClient } from "@/components/LandingClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const store = await getStoreAsync();
  const activeSlots = store.slots.filter((s) => s.drop_id === store.active_drop_id);
  const pool = activeSlots.length > 0 ? activeSlots : store.slots;
  const visibleSlots = pool.filter((s) => {
    if (s.tier === "VIP_NW_EXPRESS" && (s.is_hidden || s.booked_count >= s.max_capacity)) {
      return false;
    }
    return true;
  });

  return (
    <LandingClient
      initialDrop={store.drop}
      initialMenu={store.menu
        .filter((m) => m.is_active)
        .sort((a, b) => a.sort_order - b.sort_order)}
      initialSlots={visibleSlots}
      initialWaitlistCount={store.waitlist.filter((w) => w.status === "ACTIVE").length}
    />
  );
}
