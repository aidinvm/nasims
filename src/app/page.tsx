import { getStoreAsync } from "@/lib/store";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { verifyVipAccessToken } from "@/lib/vipAccess";
import { LandingClient } from "@/components/LandingClient";
import { ComingSoonCover } from "@/components/ComingSoonCover";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; vip?: string }>;
}) {
  const store = await getStoreAsync();
  const params = await searchParams;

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

  const vipTokenValid = verifyVipAccessToken(store.drop.id, params?.vip);
  const verifiedVipToken = vipTokenValid ? params?.vip?.trim() : undefined;

  const activeSlots = store.slots.filter(
    (s) => s.drop_id === store.active_drop_id && s.tier === "KITCHEN_PICKUP" && !s.is_hidden
  );
  const legacySlots = store.slots.filter(
    (s) => !s.drop_id && s.tier === "KITCHEN_PICKUP" && !s.is_hidden
  );
  const pool = activeSlots.length > 0 ? activeSlots : legacySlots;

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
        initialSlots={pool}
        initialWaitlistCount={store.waitlist.filter((w) => w.status === "ACTIVE").length}
        initialVipToken={verifiedVipToken}
      />
    </>
  );
}
