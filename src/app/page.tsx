import { getStoreAsync } from "@/lib/store";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { LandingClient } from "@/components/LandingClient";
import { ComingSoonCover } from "@/components/ComingSoonCover";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  const store = await getStoreAsync();
  const params = await searchParams;

  // If Coming Soon Cover Page is enabled, show it to all public visitors.
  // Signed-in operators can still inspect the live landing page at /?preview=1
  const isComingSoon = Boolean(store.drop.coming_soon_enabled);
  const adminBypass =
    isComingSoon && params?.preview === "1" && (await isAdminAuthenticated());

  if (isComingSoon && !adminBypass) {
    return (
      <ComingSoonCover
        headline={store.drop.coming_soon_headline}
        message={store.drop.coming_soon_message}
      />
    );
  }

  const activeSlots = store.slots.filter((s) => s.drop_id === store.active_drop_id);
  const pool = activeSlots.length > 0 ? activeSlots : store.slots;
  const visibleSlots = pool.filter((s) => {
    if (s.tier === "VIP_NW_EXPRESS" && (s.is_hidden || s.booked_count >= s.max_capacity)) {
      return false;
    }
    return true;
  });

  return (
    <>
      {adminBypass && (
        <div className="bg-[#C85A32] px-4 py-2 text-center text-xs font-bold text-white">
          ADMIN PREVIEW MODE — Public visitors currently see the &ldquo;Coming Soon&rdquo; cover page.{" "}
          <a href="/admin" className="underline underline-offset-2">
            Return to /admin
          </a>
        </div>
      )}
      <LandingClient
        initialDrop={store.drop}
        initialMenu={store.menu
          .filter((m) => m.is_active)
          .sort((a, b) => a.sort_order - b.sort_order)}
        initialSlots={visibleSlots}
        initialWaitlistCount={store.waitlist.filter((w) => w.status === "ACTIVE").length}
      />
    </>
  );
}
