import { DropConfig } from "./types";

export type EffectiveStoreState = "UPCOMING" | "LIVE" | "SOLD_OUT" | "CLOSED";

/**
 * Computes the upcoming Wed 12:00 PM MST -> Fri 12:00 PM MST -> Sat 12:30 PM MST
 * drop cycle relative to `nowMs` so the storefront NEVER shows a stale past Saturday date.
 */
export function getNextWeeklyCycle(nowMs: number = Date.now()): {
  opensAtIso: string;
  closesAtIso: string;
  serviceDateIso: string;
  serviceDateLabel: string;
} {
  // Find the upcoming Saturday (UTC day 6) whose Friday noon MST close (19:00 UTC Fri) hasn't passed,
  // or if it's Friday afternoon / Saturday / Sunday / Mon / Tue / Wed morning, aim at the next Wed -> Fri -> Sat cycle!
  const now = new Date(nowMs);
  // Start from today at 19:00 UTC (12:00 PM MST)
  const base = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 19, 0, 0)
  );
  const dow = base.getUTCDay(); // 0=Sun..3=Wed..5=Fri..6=Sat

  // Determine the Friday 12:00 PM MST close of the current/upcoming ordering window
  let daysToFri = (5 - dow + 7) % 7;
  if (daysToFri === 0 && base.getTime() <= nowMs) {
    daysToFri = 7;
  }
  const friClose = new Date(base.getTime() + daysToFri * 86400000);
  const wedOpen = new Date(friClose.getTime() - 2 * 86400000); // 48 hours prior: Wed 12:00 PM MST
  const satService = new Date(friClose.getTime() + 1 * 86400000 + 30 * 60000); // Sat 12:30 PM MST

  const serviceDateLabel = satService.toLocaleDateString("en-CA", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "America/Edmonton",
  });

  return {
    opensAtIso: wedOpen.toISOString(),
    closesAtIso: friClose.toISOString(),
    serviceDateIso: satService.toISOString(),
    serviceDateLabel,
  };
}

/**
 * Ensures the displayed drop schedule is never stale (e.g. never displays last Saturday's date
 * when the countdown is targeting the upcoming Wednesday).
 */
export function resolveActiveSchedule(
  drop: DropConfig,
  nowMs: number = Date.now()
): {
  opensAtIso: string;
  closesAtIso: string;
  serviceDateIso: string;
  serviceDateLabel: string;
} {
  const serviceMs = new Date(drop.service_date).getTime();
  // If the configured Saturday service date is already more than 12 hours in the past, roll to the upcoming cycle cleanly
  if (Number.isNaN(serviceMs) || serviceMs + 12 * 3600000 < nowMs) {
    return getNextWeeklyCycle(nowMs);
  }
  return {
    opensAtIso: drop.drop_opens_at,
    closesAtIso: drop.drop_closes_at,
    serviceDateIso: drop.service_date,
    serviceDateLabel: drop.service_date_label,
  };
}

/**
 * Computes the true real-time storefront ordering state from calendar timestamps
 * and operator status — enforcing the 48-hour drop window (Wed 12 PM -> Fri 12 PM MST)
 * both on the frontend AND server-side checkout API.
 */
export function getEffectiveStoreState(
  drop: DropConfig,
  nowMs: number = Date.now(),
  options?: { vipEarlyAccess?: boolean }
): {
  state: EffectiveStoreState;
  opensAtMs: number;
  vipOpensAtMs: number;
  closesAtMs: number;
  opensAtIso: string;
  vipOpensAtIso: string;
  closesAtIso: string;
  serviceDateLabel: string;
  isAcceptingOrders: boolean;
  isVipEarlyWindow: boolean;
} {
  const sched = resolveActiveSchedule(drop, nowMs);
  const opensAtMs = new Date(sched.opensAtIso).getTime();
  const vipOpensAtMs = Number.isNaN(opensAtMs) ? opensAtMs : opensAtMs - 60 * 60 * 1000;
  const vipOpensAtIso = Number.isNaN(vipOpensAtMs)
    ? sched.opensAtIso
    : new Date(vipOpensAtMs).toISOString();
  const closesAtMs = new Date(sched.closesAtIso).getTime();
  const effectiveOpenMs = options?.vipEarlyAccess ? vipOpensAtMs : opensAtMs;

  if (drop.status === "SOLD_OUT") {
    return {
      state: "SOLD_OUT",
      opensAtMs,
      vipOpensAtMs,
      closesAtMs,
      opensAtIso: sched.opensAtIso,
      vipOpensAtIso,
      closesAtIso: sched.closesAtIso,
      serviceDateLabel: sched.serviceDateLabel,
      isAcceptingOrders: false,
      isVipEarlyWindow: false,
    };
  }
  if (drop.status === "CLOSED" || drop.status === "COMPLETED" || drop.status === "DRAFT") {
    return {
      state: "CLOSED",
      opensAtMs,
      vipOpensAtMs,
      closesAtMs,
      opensAtIso: sched.opensAtIso,
      vipOpensAtIso,
      closesAtIso: sched.closesAtIso,
      serviceDateLabel: sched.serviceDateLabel,
      isAcceptingOrders: false,
      isVipEarlyWindow: false,
    };
  }

  if (!Number.isNaN(effectiveOpenMs) && nowMs < effectiveOpenMs) {
    return {
      state: "UPCOMING",
      opensAtMs,
      vipOpensAtMs,
      closesAtMs,
      opensAtIso: sched.opensAtIso,
      vipOpensAtIso,
      closesAtIso: sched.closesAtIso,
      serviceDateLabel: sched.serviceDateLabel,
      isAcceptingOrders: false,
      isVipEarlyWindow: false,
    };
  }
  if (!Number.isNaN(closesAtMs) && nowMs >= closesAtMs) {
    return {
      state: "CLOSED",
      opensAtMs,
      vipOpensAtMs,
      closesAtMs,
      opensAtIso: sched.opensAtIso,
      vipOpensAtIso,
      closesAtIso: sched.closesAtIso,
      serviceDateLabel: sched.serviceDateLabel,
      isAcceptingOrders: false,
      isVipEarlyWindow: false,
    };
  }

  const isVipEarlyWindow =
    Boolean(options?.vipEarlyAccess) &&
    !Number.isNaN(opensAtMs) &&
    nowMs >= vipOpensAtMs &&
    nowMs < opensAtMs;

  return {
    state: "LIVE",
    opensAtMs,
    vipOpensAtMs,
    closesAtMs,
    opensAtIso: sched.opensAtIso,
    vipOpensAtIso,
    closesAtIso: sched.closesAtIso,
    serviceDateLabel: sched.serviceDateLabel,
    isAcceptingOrders: true,
    isVipEarlyWindow,
  };
}
