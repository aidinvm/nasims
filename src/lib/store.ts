import {
  DropConfig,
  DropStoreSnapshot,
  FeedbackEntry,
  FulfillmentType,
  KitchenStatus,
  MenuItem,
  Order,
  OrderItem,
  PaymentProviderId,
  PaymentStatus,
  PickupSlot,
  WaitlistSubscriber,
} from "./types";
import {
  readPersistedSnapshot,
  writePersistedSnapshot,
} from "./persistence";
import { getEffectiveStoreState, getNextWeeklyCycle } from "./dropWindow";
import { verifyVipAccessToken } from "./vipAccess";
import { resolveMacrosForChoice } from "./nutrition";

export function buildLaunchDropConfig(): DropConfig {
  const cycle = getNextWeeklyCycle();
  return {
    id: "drop-01",
    title: `Batch #01 — ${cycle.serviceDateLabel}`,
    drop_number: 1,
    status: "LIVE",
    drop_opens_at: cycle.opensAtIso,
    drop_closes_at: cycle.closesAtIso,
    service_date: cycle.serviceDateIso,
    service_date_label: cycle.serviceDateLabel,
    pickup_location_label: "Permitted Calgary Commercial Kitchen • 16 Ave & Centre St N",
    weekly_box_cap: 60,
    max_boxes_per_order: 4,
    max_delivery_stops: 15,
    booked_delivery_stops: 0,
    free_delivery_threshold: 85,
    flat_delivery_fee: 7,
    gst_rate: 0.05,
    active_payment_provider: "SQUARE",
    coming_soon_enabled: false,
  };
}

/**
 * Focused v2.0 Launch Menu:
 * 3 Hot Mains + 1 Mom's Dessert + 2 High-Margin Add-Ons + 1 Sauce/Spice Side (7 SKUs)
 * Every calorie count matches exact Atwater macro math: (4 × P) + (4 × C) + (9 × F).
 */
export const LAUNCH_MENU_V2: MenuItem[] = [
  {
    id: "item-nsm-01",
    sku: "NSM-01",
    name: "Charred Beef & Saffron Chicken Bowl",
    slug: "charred-beef-saffron-chicken-bowl",
    tagline: "Flame-Grilled Medallions, Saffron Rice & Crispy Tahdig Sleeve",
    description:
      "Flame-grilled Alberta beef medallions and saffron-marinated chicken over fragrant basmati rice, roasted tomatoes, and sumac onions — with crispy golden saffron rice crust (tahdig) packed in a separate dry sleeve so it stays crunchy.",
    category: "MAIN_BOX",
    base_price: 34,
    protein_grams: 102,
    carbs_grams: 84,
    fat_grams: 34,
    calories: 1050, // 4(102) + 4(84) + 9(34) = 408 + 336 + 306 = 1,050
    servings_per_box: 2,
    vessel_type: "KRAFT_24OZ",
    vessel_label: "24 oz Wide Kraft Bowl + Dry Tahdig Sleeve",
    prep_weights_grams: {
      "Charred Beef / Saffron Chicken (g)": 360,
      "Saffron Basmati & Dry Tahdig Sleeve (g)": 260,
    },
    reheating_instructions:
      "100% fully cooked and served hot — snap the crispy tahdig from its dry sleeve right on top. Saving half for Sunday meal prep? Refrigerate within 2 hours, keep tahdig out, and warm covered for 2 min.",
    serving_style: "Served Hot • Ready to Eat",
    halal_available: true,
    allergens:
      "Gluten-Free & Dairy-Free recipe. Prepared in a commercial kitchen that handles wheat, dairy, egg, sesame & nuts.",
    image_url: "/images/nsm-01-kabab-bowl-real.jpg",
    is_active: true,
    sort_order: 1,
    initial_cap: 22,
    sold_qty: 0,
    protein_choices: ["Beef & Chicken", "Charred Beef", "Saffron Chicken"],
    protein_choice_macros: {
      "Beef & Chicken": { protein_grams: 102, carbs_grams: 84, fat_grams: 34, calories: 1050 },
      "Charred Beef": { protein_grams: 94, carbs_grams: 85, fat_grams: 46, calories: 1130 },
      "Saffron Chicken": { protein_grams: 110, carbs_grams: 83, fat_grams: 22, calories: 970 },
    },
  },
  {
    id: "item-nsm-02",
    sku: "NSM-02",
    name: "Crispy Square Pan Pizza (10×18)",
    slug: "crispy-square-pan-pizza",
    tagline: "Caramelized Crispy Cheese Edges & Whipped Ricotta",
    description:
      "Thick, airy golden-edged 10×18 Detroit-style square pan pizza baked fully to a crispy caramelized cheese crust, loaded with flame-grilled Alberta sirloin or saffron chicken, creamy whipped ricotta dollops, bright tomato sauce, and fresh basil.",
    category: "MAIN_BOX",
    base_price: 42,
    protein_grams: 112,
    carbs_grams: 116,
    fat_grams: 48,
    calories: 1344, // 4(112) + 4(116) + 9(48) = 448 + 464 + 432 = 1,344
    servings_per_box: 4,
    vessel_type: "SQUARE_BOX",
    vessel_label: "Matte Square Pizza Box",
    prep_weights_grams: {
      "Square Pan Pizza Crust (10×18)": 1,
      "Grilled Sirloin / Saffron Chicken (g)": 250,
      "Whipped Ricotta & Tomato Base (g)": 180,
    },
    reheating_instructions:
      "100% fully baked and served hot & ready to eat. Driving 20+ mins home or reheating leftovers? Slide slices directly onto a 425°F oven rack or air fryer for 3–4 minutes to restore that crispy caramelized edge.",
    serving_style: "Served Hot • Ready to Eat",
    halal_available: true,
    allergens: "Contains: Wheat/Gluten, Dairy.",
    image_url: "/images/nsm-02-square-pizza-real.jpg",
    is_active: true,
    sort_order: 2,
    initial_cap: 18,
    sold_qty: 0,
    protein_choices: ["Half & Half", "Grilled Sirloin", "Saffron Chicken"],
    protein_choice_macros: {
      "Half & Half": { protein_grams: 112, carbs_grams: 116, fat_grams: 48, calories: 1344 },
      "Grilled Sirloin": { protein_grams: 110, carbs_grams: 115, fat_grams: 52, calories: 1368 },
      "Saffron Chicken": { protein_grams: 114, carbs_grams: 117, fat_grams: 44, calories: 1320 },
    },
  },
  {
    id: "item-nsm-03",
    sku: "NSM-03",
    name: "Baked Rigatoni Protein Tray",
    slug: "baked-rigatoni-protein-tray",
    tagline: "2.2 lb Oven-Baked High-Protein Rigatoni & Ricotta Cream",
    description:
      "2.2 lb bubbling high-protein rigatoni baked in slow-simmered roasted tomato & whipped ricotta cream, stacked with flame-charred Alberta beef or chicken, fresh basil, and melted mozzarella. Holds heat better than anything on earth.",
    category: "MAIN_BOX",
    base_price: 36,
    protein_grams: 108,
    carbs_grams: 110,
    fat_grams: 38,
    calories: 1214, // 4(108) + 4(110) + 9(38) = 432 + 440 + 342 = 1,214
    servings_per_box: 2,
    vessel_type: "FOIL_TRAY",
    vessel_label: "Oven-Safe Foil Pan",
    prep_weights_grams: {
      "Oven-Safe Foil Pasta Tray (2.2 lb)": 1,
      "Charred Beef / Chicken (g)": 280,
      "Roasted Tomato-Ricotta Cream (g)": 300,
    },
    reheating_instructions:
      "100% fully baked and served bubbling hot in an oven-safe foil pan. For next-day meal prep, remove lid and warm directly in the foil pan at 400°F for 8–10 minutes.",
    serving_style: "Served Hot • Ready to Eat",
    halal_available: true,
    allergens: "Contains: Wheat/Gluten, Dairy.",
    image_url: "/images/nsm-03-baked-rigatoni-real.jpg",
    is_active: true,
    sort_order: 3,
    initial_cap: 20,
    sold_qty: 0,
    protein_choices: ["Beef & Chicken", "Charred Beef", "Saffron Chicken"],
    protein_choice_macros: {
      "Beef & Chicken": { protein_grams: 108, carbs_grams: 110, fat_grams: 38, calories: 1214 },
      "Charred Beef": { protein_grams: 102, carbs_grams: 111, fat_grams: 46, calories: 1266 },
      "Saffron Chicken": { protein_grams: 114, carbs_grams: 109, fat_grams: 30, calories: 1162 },
    },
  },
  {
    id: "item-nsm-04",
    sku: "NSM-04",
    name: "Lighter Espresso Tiramisu Tray",
    slug: "lighter-espresso-tiramisu-tray",
    tagline: "Mom’s Signature Shareable Tray • Lighter Whipped Mascarpone Cream",
    description:
      "Two generous shareable squares crafted by Mom with velvety whipped mascarpone espresso cream, dark-roast soaked biscuits, and Dutch cocoa dusting. Rich, creamy, and noticeably lighter.",
    category: "DESSERT",
    base_price: 15,
    protein_grams: 22,
    carbs_grams: 46,
    fat_grams: 18,
    calories: 434, // 4(22) + 4(46) + 9(18) = 88 + 184 + 162 = 434
    servings_per_box: 2,
    vessel_type: "DESSERT_CARTON",
    vessel_label: "Shareable Dessert Tray",
    prep_weights_grams: {
      "Mom's Tiramisu Share Tray (2 Squares)": 1,
    },
    reheating_instructions:
      "Served chilled (≤ 4°C) in a separate cool bag. Ready to enjoy straight from the fridge; best within 48 hours.",
    serving_style: "Served Chilled",
    halal_available: false,
    allergens: "Contains: Wheat/Gluten, Dairy, Egg.",
    image_url: "/images/nsm-04-tiramisu-real.jpg",
    is_active: true,
    sort_order: 4,
    initial_cap: 20,
    sold_qty: 0,
  },
  {
    id: "item-nsm-05",
    sku: "NSM-05",
    name: "Mama’s Hearth Fantasy Bread Twin-Pack",
    slug: "mamas-hearth-fantasy-bread-twin-pack",
    tagline: "2 Warm Blistered Fantasy Bread Loaves (Mom’s Lane)",
    description:
      "Two fresh hearth-baked blistered fantasy bread loaves brushed with extra-virgin olive oil and flaky sea salt. Built for tearing and dipping into baked rigatoni or garlic-herb yogurt.",
    category: "ADD_ON",
    base_price: 9,
    protein_grams: 18,
    carbs_grams: 80,
    fat_grams: 16,
    calories: 536, // 4(18) + 4(80) + 9(16) = 72 + 320 + 144 = 536 (honest olive-oil fat!)
    servings_per_box: 2,
    vessel_type: "KRAFT_BREAD_BAG",
    vessel_label: "Kraft Bread Bag",
    prep_weights_grams: {
      "Hearth Fantasy Bread Loaf": 2,
    },
    reheating_instructions:
      "100% fully baked and served warm, ready to tear and dip. Want an extra-crackling crust later? Warm directly on a 425°F oven rack for 2–3 minutes.",
    serving_style: "Fresh Baked • Served Warm",
    halal_available: false,
    allergens: "Contains: Wheat/Gluten. May contain traces of Sesame.",
    image_url: "/images/nsm-05-flatbread-tear-real.jpg",
    is_active: true,
    sort_order: 5,
    initial_cap: 25,
    sold_qty: 0,
  },
  {
    id: "item-nsm-06",
    sku: "NSM-06",
    name: "Extra Grilled Protein & Mushroom Cup",
    slug: "extra-grilled-protein-mushroom-cup",
    tagline: "Flame-Grilled Beef or Chicken + Seared Garlic Mushrooms",
    description:
      "A generous 12 oz side cup stacked with flame-grilled AAA Alberta sirloin cubes, saffron chicken (or half & half), and flame-seared garlic cremini mushrooms. Effortlessly push any shareable box past 165g total protein.",
    category: "ADD_ON",
    base_price: 16,
    protein_grams: 63,
    carbs_grams: 5,
    fat_grams: 13,
    calories: 389, // 4(63) + 4(5) + 9(13) = 252 + 20 + 117 = 389 (200g grilled meat + 75g seared cremini mushrooms w/ EVOO)
    servings_per_box: 2,
    vessel_type: "KRAFT_12OZ_CUP",
    vessel_label: "12 oz Kraft Side Cup",
    prep_weights_grams: {
      "Extra Grilled Protein (g)": 200,
      "Seared Garlic Cremini Mushrooms (g)": 75,
    },
    reheating_instructions:
      "100% fully grilled and served hot & ready to eat. Reheating later? Toss in a hot skillet for 60 seconds.",
    serving_style: "Served Hot • Ready to Eat",
    halal_available: true,
    allergens:
      "Gluten-Free & Dairy-Free recipe. Prepared in a shared commercial kitchen.",
    image_url: "/images/nsm-06-protein-cup-real.jpg",
    is_active: true,
    sort_order: 6,
    initial_cap: 25,
    sold_qty: 0,
    protein_choices: ["Half & Half", "Grilled Sirloin", "Saffron Chicken"],
    protein_choice_macros: {
      "Half & Half": { protein_grams: 63, carbs_grams: 5, fat_grams: 13, calories: 389 },
      "Grilled Sirloin": { protein_grams: 61, carbs_grams: 4, fat_grams: 16, calories: 404 },
      "Saffron Chicken": { protein_grams: 65, carbs_grams: 6, fat_grams: 10, calories: 374 },
    },
  },
  {
    id: "item-nsm-07",
    sku: "NSM-07",
    name: "House Sauce & Spice Duo",
    slug: "house-sauce-spice-duo",
    tagline: "Garlic-Herb Cucumber Yogurt + Charred Chili Oil (2 × 2 oz)",
    description:
      "Cool, bright garlic-herb cucumber yogurt (mast-o-khiar) paired with warm charred chili oil — customize your dip and heat level on any bowl, pizza, or fantasy bread.",
    category: "ADD_ON",
    base_price: 3,
    protein_grams: 4,
    carbs_grams: 5,
    fat_grams: 10,
    calories: 126, // 4(4) + 4(5) + 9(10) = 16 + 20 + 90 = 126
    servings_per_box: 2,
    vessel_type: "DELI_SAUCE_DUO",
    vessel_label: "2 × 2 oz Deli Sauce Cups",
    prep_weights_grams: {
      "Garlic-Herb Yogurt Cup (2 oz)": 1,
      "Charred Chili Oil Cup (2 oz)": 1,
    },
    reheating_instructions:
      "Served chilled and ready to dip — spoon cool garlic-herb yogurt and drizzle charred chili oil straight over any hot dish.",
    serving_style: "Served Chilled",
    halal_available: false,
    allergens: "Contains: Dairy (Yogurt).",
    image_url: "/images/nsm-07-sauce-duo-real.jpg",
    is_active: true,
    sort_order: 7,
    initial_cap: 40,
    sold_qty: 0,
  },
];

/**
 * Dual Saturday Pickup Waves (NO residential driveway pickup; NO dead-zone 2:45–4:15 PM slot!):
 * Wave 1 — Lunch / Post-Workout: 12:30 PM – 2:30 PM
 * Wave 2 — Saturday Dinner / Sunday Meal Prep: 4:30 PM – 6:30 PM
 */
export function buildDefaultSlotsV2(dropId: string): PickupSlot[] {
  return [
    {
      id: `slot-${dropId}-1230`,
      drop_id: dropId,
      tier: "KITCHEN_PICKUP",
      wave: "LUNCH",
      label: "12:30 PM – 1:30 PM (Lunch Wave)",
      window_start: "12:30",
      window_end: "13:30",
      max_capacity: 15,
      booked_count: 0,
      is_hidden: false,
    },
    {
      id: `slot-${dropId}-1330`,
      drop_id: dropId,
      tier: "KITCHEN_PICKUP",
      wave: "LUNCH",
      label: "1:30 PM – 2:30 PM (Post-Workout)",
      window_start: "13:30",
      window_end: "14:30",
      max_capacity: 15,
      booked_count: 0,
      is_hidden: false,
    },
    {
      id: `slot-${dropId}-1630`,
      drop_id: dropId,
      tier: "KITCHEN_PICKUP",
      wave: "DINNER",
      label: "4:30 PM – 5:30 PM (Dinner Wave)",
      window_start: "16:30",
      window_end: "17:30",
      max_capacity: 15,
      booked_count: 0,
      is_hidden: false,
    },
    {
      id: `slot-${dropId}-1730`,
      drop_id: dropId,
      tier: "KITCHEN_PICKUP",
      wave: "DINNER",
      label: "5:30 PM – 6:30 PM (Dinner / Prep)",
      window_start: "17:30",
      window_end: "18:30",
      max_capacity: 15,
      booked_count: 0,
      is_hidden: false,
    },
  ];
}

function createCleanSeedSnapshot(): DropStoreSnapshot {
  const drop1 = buildLaunchDropConfig();
  return {
    active_drop_id: drop1.id,
    drops: [drop1],
    drop: drop1,
    menu: structuredClone(LAUNCH_MENU_V2),
    slots: buildDefaultSlotsV2(drop1.id),
    orders: [],
    waitlist: [],
    feedback: [],
  };
}

export interface BatchInventorySummary {
  masterCap: number;
  totalMainSold: number;
  sumMainSkuCaps: number;
  sumMainSkuRemaining: number;
  masterRemaining: number;
  effectiveTotalCap: number;
  remainingMainBoxes: number;
}

/**
 * Unified inventory math combining the Master Weekly Box Cap (`drop.weekly_box_cap`)
 * with individual active MAIN_BOX SKU caps (`item.initial_cap`).
 * - Each individual dish is bounded by `item.initial_cap - item.sold_qty`.
 * - Total main boxes across ALL dishes are ALSO hard-capped by `drop.weekly_box_cap`.
 */
export function computeBatchInventory(
  drop: DropConfig,
  menu: MenuItem[]
): BatchInventorySummary {
  const activeMains = menu.filter((m) => m.category === "MAIN_BOX" && m.is_active);
  const masterCap = Math.max(1, Number(drop.weekly_box_cap || 60));
  const totalMainSold = activeMains.reduce((sum, m) => sum + Math.max(0, m.sold_qty), 0);
  const sumMainSkuCaps = activeMains.reduce((sum, m) => sum + Math.max(0, m.initial_cap), 0);
  const sumMainSkuRemaining = activeMains.reduce(
    (sum, m) => sum + Math.max(0, m.initial_cap - m.sold_qty),
    0
  );
  const masterRemaining = Math.max(0, masterCap - totalMainSold);
  const effectiveTotalCap = Math.min(masterCap, sumMainSkuCaps);
  const remainingMainBoxes = Math.min(masterRemaining, sumMainSkuRemaining);

  return {
    masterCap,
    totalMainSold,
    sumMainSkuCaps,
    sumMainSkuRemaining,
    masterRemaining,
    effectiveTotalCap,
    remainingMainBoxes,
  };
}

export async function getStoreAsync(): Promise<DropStoreSnapshot> {
  const existing = await readPersistedSnapshot();
  if (existing) {
    return existing;
  }
  const seeded = createCleanSeedSnapshot();
  await writePersistedSnapshot(seeded);
  return seeded;
}

export async function saveStoreAsync(snapshot: DropStoreSnapshot): Promise<void> {
  await writePersistedSnapshot(snapshot);
}

export function validateCalgaryPostalCode(raw: string): {
  valid: boolean;
  normalized: string;
  zone?: "NW" | "NE" | "SW" | "SE" | "CENTRAL";
  reason?: string;
} {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length < 3) {
    return {
      valid: false,
      normalized: cleaned,
      reason: "Enter a Calgary postal code (e.g. T2N 1N4 or T3A 2K8).",
    };
  }
  const formatted =
    cleaned.length >= 6 ? `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)}` : cleaned;

  if (!cleaned.startsWith("T2") && !cleaned.startsWith("T3")) {
    return {
      valid: false,
      normalized: formatted,
      reason:
        "Zone delivery currently covers Calgary T2 & T3 postal codes. Select Saturday Kitchen Pickup for free!",
    };
  }

  const fsa = cleaned.slice(0, 3);
  let zone: "NW" | "NE" | "SW" | "SE" | "CENTRAL" = "CENTRAL";
  if (["T2N", "T2L", "T2K", "T3A", "T3B", "T3G", "T3L", "T3P", "T3R"].includes(fsa)) {
    zone = "NW";
  } else if (["T2E", "T2A", "T1Y", "T3J", "T3K", "T3N"].includes(fsa)) {
    zone = "NE";
  } else if (["T2T", "T2V", "T2W", "T2Y", "T3C", "T3E", "T3H"].includes(fsa)) {
    zone = "SW";
  } else if (["T2G", "T2H", "T2J", "T2X", "T2Z", "T3M", "T3S"].includes(fsa)) {
    zone = "SE";
  }

  return { valid: true, normalized: formatted, zone };
}

export interface CreateOrderInput {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  fulfillment_type: FulfillmentType;
  pickup_slot_id?: string;
  delivery_address?: string;
  postal_code?: string;
  customer_notes?: string;
  sms_opt_in: boolean;
  payment_provider?: PaymentProviderId;
  payment_status?: PaymentStatus;
  bypass_live_check?: boolean;
  vip_token?: string;
  items: {
    sku: string;
    quantity: number;
    protein_choice?: string;
  }[];
}

export async function reserveAndCreateOrder(input: CreateOrderInput): Promise<{
  ok: boolean;
  order?: Order;
  error?: string;
}> {
  const store = await getStoreAsync();

  if (!input.bypass_live_check) {
    const vipEarlyAccess = verifyVipAccessToken(store.drop.id, input.vip_token);
    const windowCheck = getEffectiveStoreState(store.drop, Date.now(), {
      vipEarlyAccess,
    });
    if (!windowCheck.isAcceptingOrders) {
      return {
        ok: false,
        error:
          windowCheck.state === "UPCOMING"
            ? "Ordering isn't open yet! Our 48-hour pre-order window opens Wednesday at 12:00 PM MST (11:00 AM for VIPs)."
            : windowCheck.state === "SOLD_OUT"
            ? "This week's batch is completely sold out. Join the VIP list for next week!"
            : "This week's 48-hour ordering window has closed. Join the VIP list for next week's drop!",
      };
    }
  }

  if (!input.items.length) {
    return { ok: false, error: "Order must include at least one item." };
  }

  const resolvedItems: OrderItem[] = [];
  let subtotal = 0;
  let totalProtein = 0;
  let mainBoxCount = 0;

  for (const req of input.items) {
    const skuItem = store.menu.find((m) => m.sku === req.sku);
    if (!skuItem) {
      return { ok: false, error: `Item ${req.sku} was not found.` };
    }
    if (skuItem.category === "MAIN_BOX") {
      mainBoxCount += req.quantity;
    }
    const remaining = skuItem.initial_cap - skuItem.sold_qty;
    if (!input.bypass_live_check && (req.quantity <= 0 || req.quantity > remaining)) {
      return {
        ok: false,
        error: `${skuItem.name} does not have enough remaining availability in this batch.`,
      };
    }
    const chosenMacros = resolveMacrosForChoice(skuItem, req.protein_choice);
    subtotal += skuItem.base_price * req.quantity;
    totalProtein += chosenMacros.protein_grams * req.quantity;
    resolvedItems.push({
      menu_item_id: skuItem.id,
      sku: skuItem.sku,
      name: skuItem.name,
      quantity: req.quantity,
      unit_price: skuItem.base_price,
      protein_grams: chosenMacros.protein_grams,
      protein_choice: req.protein_choice,
    });
  }

  const maxPerOrder = store.drop.max_boxes_per_order || 4;
  if (!input.bypass_live_check && mainBoxCount > maxPerOrder) {
    return {
      ok: false,
      error: `Limit ${maxPerOrder} main boxes per order so more Calgary households can grab this week's batch.`,
    };
  }

  // Enforce the Master Weekly Box Cap across ALL active MAIN_BOX SKUs combined
  if (!input.bypass_live_check && mainBoxCount > 0) {
    const batchInv = computeBatchInventory(store.drop, store.menu);
    if (mainBoxCount > batchInv.masterRemaining) {
      return {
        ok: false,
        error:
          batchInv.masterRemaining <= 0
            ? `This week's ${batchInv.masterCap}-box batch is completely claimed! Join the VIP list for next week.`
            : `Only ${batchInv.masterRemaining} main box${batchInv.masterRemaining === 1 ? "" : "es"} left in this week's ${batchInv.masterCap}-box batch.`,
      };
    }
  }

  let slot: PickupSlot | undefined;
  let deliveryFee = 0;
  let deliveryZone: "NW" | "NE" | "SW" | "SE" | "CENTRAL" | undefined;
  let normalizedPostal: string | undefined;

  if (input.fulfillment_type === "ZONE_DELIVERY") {
    if (!input.bypass_live_check && store.drop.booked_delivery_stops >= store.drop.max_delivery_stops) {
      return {
        ok: false,
        error: "All 15 Saturday delivery stops are claimed. Switch to free Saturday Kitchen Pickup!",
      };
    }
    const check = validateCalgaryPostalCode(input.postal_code ?? "");
    if (!check.valid && !input.bypass_live_check) {
      return { ok: false, error: check.reason ?? "Invalid Calgary postal code." };
    }
    normalizedPostal = check.normalized || input.postal_code?.toUpperCase();
    deliveryZone = check.zone || "NW";
    deliveryFee =
      subtotal >= store.drop.free_delivery_threshold ? 0 : store.drop.flat_delivery_fee;
  } else {
    slot =
      store.slots.find(
        (s) => s.id === input.pickup_slot_id && s.drop_id === store.active_drop_id
      ) || store.slots.find((s) => s.id === input.pickup_slot_id);
    if (!slot && !input.bypass_live_check) {
      return { ok: false, error: "Please select a Saturday pickup window." };
    }
    if (slot && !input.bypass_live_check && slot.booked_count >= slot.max_capacity) {
      return {
        ok: false,
        error: `Window ${slot.label} just filled up. Please choose another Saturday window.`,
      };
    }
  }

  for (const req of input.items) {
    const skuItem = store.menu.find((m) => m.sku === req.sku)!;
    skuItem.sold_qty += req.quantity;
  }

  if (input.fulfillment_type === "ZONE_DELIVERY") {
    store.drop.booked_delivery_stops += 1;
  } else if (slot) {
    slot.booked_count += 1;
  }

  const gstAmount = Number(((subtotal + deliveryFee) * store.drop.gst_rate).toFixed(2));
  const totalPaid = Number((subtotal + deliveryFee + gstAmount).toFixed(2));
  const maxNum = store.orders.reduce((max, o) => {
    const n = parseInt(o.order_number.replace(/\D/g, ""), 10);
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 1040);
  const nextNumber = maxNum + 1;
  const bagNum = String(store.orders.length + 1).padStart(2, "0");

  const order: Order = {
    id: `ord-${nextNumber}-${Date.now().toString(36)}`,
    order_number: `NSM-${nextNumber}`,
    bag_number: `Bag #${bagNum}`,
    drop_id: store.drop.id,
    customer_name: input.customer_name.trim(),
    customer_phone: input.customer_phone.trim(),
    customer_email: input.customer_email.trim(),
    fulfillment_type: input.fulfillment_type,
    pickup_slot_id: slot?.id,
    pickup_slot_label: slot?.label,
    delivery_address: input.delivery_address?.trim(),
    postal_code: normalizedPostal,
    delivery_zone: deliveryZone,
    payment_status: input.payment_status ?? "PAID",
    payment_provider: input.payment_provider ?? store.drop.active_payment_provider,
    payment_reference: `SQ-NSM-${nextNumber}`,
    kitchen_status: "QUEUED",
    subtotal,
    delivery_fee: deliveryFee,
    gst_amount: gstAmount,
    total_paid: totalPaid,
    total_protein_grams: totalProtein,
    customer_notes: input.customer_notes?.trim(),
    sms_opt_in: input.sms_opt_in,
    items: resolvedItems,
    created_at: new Date().toISOString(),
  };

  store.orders.unshift(order);

  const postOrderInv = computeBatchInventory(store.drop, store.menu);
  if (postOrderInv.remainingMainBoxes === 0 && !input.bypass_live_check) {
    store.drop.status = "SOLD_OUT";
  }

  await saveStoreAsync(store);
  return { ok: true, order };
}

export async function addWaitlistSubscriber(input: {
  first_name?: string;
  phone_e164: string;
  email: string;
  preferred_zone?: string;
}): Promise<{ subscriber: WaitlistSubscriber; totalWaitlist: number }> {
  const store = await getStoreAsync();
  const existing = store.waitlist.find(
    (w) =>
      (input.email && w.email.toLowerCase() === input.email.toLowerCase()) ||
      (input.phone_e164 && w.phone_e164 === input.phone_e164)
  );
  if (existing) {
    existing.status = "ACTIVE";
    if (input.first_name) existing.first_name = input.first_name.trim();
    if (input.preferred_zone) existing.preferred_zone = input.preferred_zone;
    await saveStoreAsync(store);
    return {
      subscriber: existing,
      totalWaitlist: store.waitlist.filter((w) => w.status === "ACTIVE").length,
    };
  }
  const maxVip = store.waitlist.reduce((m, w) => Math.max(m, w.vip_number || 0), 0);
  const sub: WaitlistSubscriber = {
    id: `wl-${Date.now()}`,
    first_name: input.first_name?.trim() || undefined,
    phone_e164: input.phone_e164.trim(),
    email: input.email.trim(),
    preferred_zone: input.preferred_zone || "NW",
    vip_number: maxVip + 1,
    status: "ACTIVE",
    created_at: new Date().toISOString(),
  };
  store.waitlist.unshift(sub);
  await saveStoreAsync(store);
  return {
    subscriber: sub,
    totalWaitlist: store.waitlist.filter((w) => w.status === "ACTIVE").length,
  };
}

export async function markCurbsideArrivedByPhone(phone: string): Promise<Order | undefined> {
  const store = await getStoreAsync();
  const digits = phone.replace(/\D/g, "").slice(-10);
  const order = store.orders.find(
    (o) =>
      o.customer_phone.replace(/\D/g, "").slice(-10) === digits &&
      o.fulfillment_type !== "ZONE_DELIVERY"
  );
  if (!order) return undefined;
  order.curbside_arrived = true;
  order.curbside_arrived_at = new Date().toISOString();
  await saveStoreAsync(store);
  return order;
}

export async function updateOrderKitchenStatus(
  orderId: string,
  status: KitchenStatus
): Promise<Order | undefined> {
  const store = await getStoreAsync();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return undefined;
  order.kitchen_status = status;
  await saveStoreAsync(store);
  return order;
}
