import { DropConfig } from "./types";

export type EffectiveStoreState = "UPCOMING" | "LIVE" | "SOLD_OUT" | "CLOSED";

/**
 * Computes the true real-time storefront ordering state from the drop's calendar timestamps
 * and operator status — enforcing the AK Pizza-style 24-hour drop window (Thu 12 PM -> Fri 12 PM MST)
 * both on the frontend AND server-side checkout API.
 */
export function getEffectiveStoreState(
  drop: DropConfig,
  nowMs: number = Date.now()
): {
  state: EffectiveStoreState;
  opensAtMs: number;
  closesAtMs: number;
  isAcceptingOrders: boolean;
} {
  const opensAtMs = new Date(drop.drop_opens_at).getTime();
  const closesAtMs = new Date(drop.drop_closes_at).getTime();

  // Explicit operator kill-switches always win
  if (drop.status === "SOLD_OUT") {
    return { state: "SOLD_OUT", opensAtMs, closesAtMs, isAcceptingOrders: false };
  }
  if (drop.status === "CLOSED" || drop.status === "COMPLETED" || drop.status === "DRAFT") {
    return { state: "CLOSED", opensAtMs, closesAtMs, isAcceptingOrders: false };
  }

  // Time-gated enforcement (blocks Sunday -> Thursday 11:59 AM and after Friday 12:00 PM!)
  if (!Number.isNaN(opensAtMs) && nowMs < opensAtMs) {
    return { state: "UPCOMING", opensAtMs, closesAtMs, isAcceptingOrders: false };
  }
  if (!Number.isNaN(closesAtMs) && nowMs >= closesAtMs) {
    return { state: "CLOSED", opensAtMs, closesAtMs, isAcceptingOrders: false };
  }

  // Inside the 24-hour ordering window!
  return { state: "LIVE", opensAtMs, closesAtMs, isAcceptingOrders: true };
}
