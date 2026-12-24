import { NextRequest, NextResponse } from "next/server";
import {
  addWaitlistSubscriber,
  buildDefaultSlotsV2,
  buildLaunchDropConfig,
  computeBatchInventory,
  getStoreAsync,
  LAUNCH_MENU_V2,
  markCurbsideArrivedByPhone,
  reserveAndCreateOrder,
  saveStoreAsync,
} from "@/lib/store";
import { getStorageMode, writeWeeklyPeriodArchive } from "@/lib/persistence";
import { isEmailConfigured, sendVipEmailBlast, VipBlastMode } from "@/lib/email";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { calculateExactCalories } from "@/lib/nutrition";
import { getSquareConfig } from "@/lib/square";
import { buildVipAccessUrl } from "@/lib/vipAccess";
import {
  CustomerSummary,
  DropConfig,
  DropStatus,
  DropStoreSnapshot,
  FulfillmentType,
  KitchenStatus,
  MenuCategory,
  MenuItem,
  PaymentProviderId,
  PaymentStatus,
  PickupSlot,
} from "@/lib/types";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function scaleActiveMainSkuCaps(menu: MenuItem[], targetTotal: number) {
  const activeMains = menu.filter((m) => m.category === "MAIN_BOX" && m.is_active);
  if (!activeMains.length) return;
  const totalSold = activeMains.reduce((s, m) => s + Math.max(0, m.sold_qty), 0);
  const effectiveTarget = Math.max(targetTotal, totalSold);
  const currentSum = activeMains.reduce((s, m) => s + Math.max(0, m.initial_cap), 0);

  let allocated = 0;
  const nextCaps = activeMains.map((m) => {
    const share =
      currentSum > 0
        ? Math.round((Math.max(0, m.initial_cap) / currentSum) * effectiveTarget)
        : Math.floor(effectiveTarget / activeMains.length);
    const bounded = Math.max(m.sold_qty, share);
    allocated += bounded;
    return { item: m, cap: bounded };
  });

  // Adjust rounding remainder cleanly on the largest/first main item
  let diff = effectiveTarget - allocated;
  let guard = 0;
  while (diff !== 0 && guard < 100) {
    guard++;
    for (const entry of nextCaps) {
      if (diff === 0) break;
      if (diff > 0) {
        entry.cap += 1;
        diff -= 1;
      } else if (entry.cap > entry.item.sold_qty) {
        entry.cap -= 1;
        diff += 1;
      }
    }
    if (diff < 0 && nextCaps.every((e) => e.cap <= e.item.sold_qty)) break;
  }

  for (const entry of nextCaps) {
    entry.item.initial_cap = entry.cap;
  }
}

function computeAdminSnapshot(store: DropStoreSnapshot) {
  const allPaidOrders = store.orders.filter((o) => o.payment_status === "PAID");
  const allTimeRevenue = Number(
    allPaidOrders.reduce((acc, o) => acc + o.total_paid, 0).toFixed(2)
  );
  const allTimeAov =
    allPaidOrders.length > 0
      ? Number((allTimeRevenue / allPaidOrders.length).toFixed(2))
      : 0;

  // Per-week breakdown
  const periodStats: Record<
    string,
    { orderCount: number; paidCount: number; revenue: number; aov: number; proteinKg: number }
  > = {};

  for (const d of store.drops) {
    const dropOrders = store.orders.filter((o) => o.drop_id === d.id);
    const paid = dropOrders.filter((o) => o.payment_status === "PAID");
    const rev = Number(paid.reduce((s, o) => s + o.total_paid, 0).toFixed(2));
    periodStats[d.id] = {
      orderCount: dropOrders.length,
      paidCount: paid.length,
      revenue: rev,
      aov: paid.length > 0 ? Number((rev / paid.length).toFixed(2)) : 0,
      proteinKg: Number(
        (paid.reduce((s, o) => s + o.total_protein_grams, 0) / 1000).toFixed(2)
      ),
    };
  }

  // Auto-compiled Customer CRM across ALL weekly drops
  const customerMap = new Map<string, CustomerSummary>();
  for (const o of store.orders) {
    const key = (o.customer_email || o.customer_phone).toLowerCase();
    const existing = customerMap.get(key);
    const addVal = o.payment_status === "PAID" ? o.total_paid : 0;
    const addProt = o.payment_status === "PAID" ? o.total_protein_grams : 0;
    if (existing) {
      existing.totalOrders += 1;
      existing.lifetimeValue = Number((existing.lifetimeValue + addVal).toFixed(2));
      existing.totalProteinGrams += addProt;
      if (o.created_at > existing.lastOrderDate) {
        existing.lastOrderDate = o.created_at;
        existing.lastDropId = o.drop_id;
      }
    } else {
      customerMap.set(key, {
        email: o.customer_email,
        name: o.customer_name,
        phone: o.customer_phone,
        totalOrders: 1,
        lifetimeValue: Number(addVal.toFixed(2)),
        totalProteinGrams: addProt,
        lastOrderDate: o.created_at,
        lastDropId: o.drop_id,
      });
    }
  }
  const customers = Array.from(customerMap.values()).sort(
    (a, b) => b.lifetimeValue - a.lifetimeValue
  );

  // Prep totals for active drop (client can also filter by selected period!)
  const activePaid = allPaidOrders.filter((o) => o.drop_id === store.active_drop_id);
  const prepTotals: Record<string, number> = {};
  const packagingCounts: Record<string, number> = {};

  for (const order of activePaid) {
    for (const item of order.items) {
      const sku = store.menu.find((m) => m.sku === item.sku);
      if (!sku) continue;
      packagingCounts[sku.vessel_label] =
        (packagingCounts[sku.vessel_label] || 0) + item.quantity;
      for (const [ingredient, weight] of Object.entries(sku.prep_weights_grams)) {
        const key = item.protein_choice
          ? `${ingredient} [${item.protein_choice}]`
          : ingredient;
        prepTotals[key] = (prepTotals[key] || 0) + weight * item.quantity;
      }
    }
  }

  const batchInv = computeBatchInventory(store.drop, store.menu);

  return {
    storageMode: getStorageMode(),
    emailConfigured: isEmailConfigured(),
    squareConfigured: getSquareConfig().isConfigured,
    vipAccessUrl: buildVipAccessUrl(store.drop.id),
    active_drop_id: store.active_drop_id,
    drops: [...store.drops].sort(
      (a, b) => new Date(b.service_date).getTime() - new Date(a.service_date).getTime()
    ),
    drop: store.drop,
    menu: [...store.menu].sort((a, b) => a.sort_order - b.sort_order),
    slots: store.slots,
    orders: store.orders,
    waitlist: store.waitlist,
    feedback: store.feedback,
    customers,
    periodStats,
    telemetry: {
      grossRevenue: allTimeRevenue,
      aov: allTimeAov,
      aovTarget: 62,
      paidOrderCount: allPaidOrders.length,
      totalOrderCount: store.orders.length,
      totalProteinKg: Number(
        (allPaidOrders.reduce((acc, o) => acc + o.total_protein_grams, 0) / 1000).toFixed(2)
      ),
      remainingMainBoxes: batchInv.remainingMainBoxes,
      weeklyBoxCap: batchInv.masterCap,
      totalMainSold: batchInv.totalMainSold,
      sumMainSkuCaps: batchInv.sumMainSkuCaps,
      effectiveTotalCap: batchInv.effectiveTotalCap,
    },
    prepTotals,
    packagingCounts,
  };
}

function buildDefaultSlotsForDrop(dropId: string): PickupSlot[] {
  return buildDefaultSlotsV2(dropId);
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const store = await getStoreAsync();
  return NextResponse.json(computeAdminSnapshot(store), { headers: NO_STORE_HEADERS });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const store = await getStoreAsync();

    switch (body.action) {
      /* ---------------- MULTI-WEEK CALENDAR & DROPS ---------------- */
      case "CREATE_DROP_PERIOD": {
        const d = body.drop || {};
        const nextNum =
          store.drops.reduce((m, dr) => Math.max(m, dr.drop_number || 0), 0) + 1;
        const dropId = `drop-${String(nextNum).padStart(2, "0")}-${Date.now().toString(36).slice(-3)}`;

        const newDrop: DropConfig = {
          id: dropId,
          title: String(d.title || `Batch #${String(nextNum).padStart(2, "0")} — Saturday Afternoon Drop`).trim(),
          drop_number: nextNum,
          status: (d.status || "WAITLIST") as DropStatus,
          drop_opens_at: String(d.drop_opens_at || new Date().toISOString()),
          drop_closes_at: String(d.drop_closes_at || new Date(Date.now() + 86400000).toISOString()),
          service_date: String(d.service_date || new Date(Date.now() + 172800000).toISOString()),
          service_date_label: String(d.service_date_label || "Saturday").trim(),
          pickup_location_label: String(
            d.pickup_location_label || store.drop.pickup_location_label
          ).trim(),
          weekly_box_cap: Math.max(1, Number(d.weekly_box_cap || 60)),
          max_boxes_per_order: Math.max(1, Number(d.max_boxes_per_order || 4)),
          max_delivery_stops: Math.max(0, Number(d.max_delivery_stops ?? 15)),
          booked_delivery_stops: 0,
          free_delivery_threshold: Math.max(0, Number(d.free_delivery_threshold ?? 85)),
          flat_delivery_fee: Math.max(0, Number(d.flat_delivery_fee ?? 7)),
          gst_rate: 0.05,
          active_payment_provider: store.drop.active_payment_provider || "SQUARE",
        };

        store.drops.push(newDrop);
        store.slots.push(...buildDefaultSlotsForDrop(dropId));

        if (d.make_active) {
          store.active_drop_id = dropId;
          store.drop = newDrop;
          store.menu.forEach((m) => {
            m.sold_qty = 0;
          });
        }
        await saveStoreAsync(store);
        break;
      }

      case "UPDATE_DROP_PERIOD": {
        const d = body.drop || {};
        const target = store.drops.find((dr) => dr.id === (d.id || store.active_drop_id));
        if (!target) {
          return NextResponse.json({ error: "Drop period not found." }, { status: 404 });
        }
        if (typeof d.title === "string" && d.title.trim()) target.title = d.title.trim();
        if (typeof d.status === "string") target.status = d.status as DropStatus;
        if (typeof d.drop_opens_at === "string" && d.drop_opens_at) {
          target.drop_opens_at = d.drop_opens_at;
        }
        if (typeof d.drop_closes_at === "string" && d.drop_closes_at) {
          target.drop_closes_at = d.drop_closes_at;
        }
        if (typeof d.service_date === "string" && d.service_date) {
          target.service_date = d.service_date;
        }
        if (typeof d.service_date_label === "string" && d.service_date_label.trim()) {
          target.service_date_label = d.service_date_label.trim();
        }
        if (typeof d.pickup_location_label === "string" && d.pickup_location_label.trim()) {
          target.pickup_location_label = d.pickup_location_label.trim();
        }
        if (typeof d.weekly_box_cap === "number" && d.weekly_box_cap > 0) {
          target.weekly_box_cap = Math.round(d.weekly_box_cap);
          if (body.autoSyncSkuCaps && target.id === store.active_drop_id) {
            scaleActiveMainSkuCaps(store.menu, target.weekly_box_cap);
          }
        }
        if (typeof d.max_boxes_per_order === "number" && d.max_boxes_per_order >= 1) {
          target.max_boxes_per_order = d.max_boxes_per_order;
        }
        if (typeof d.max_delivery_stops === "number" && d.max_delivery_stops >= 0) {
          target.max_delivery_stops = d.max_delivery_stops;
        }
        if (typeof d.free_delivery_threshold === "number" && d.free_delivery_threshold >= 0) {
          target.free_delivery_threshold = d.free_delivery_threshold;
        }
        if (typeof d.flat_delivery_fee === "number" && d.flat_delivery_fee >= 0) {
          target.flat_delivery_fee = d.flat_delivery_fee;
        }
        if (typeof d.active_payment_provider === "string") {
          target.active_payment_provider = d.active_payment_provider as PaymentProviderId;
        }
        if (target.id === store.active_drop_id) {
          store.drop = target;
        }
        await saveStoreAsync(store);
        break;
      }

      case "SET_ACTIVE_DROP": {
        const target = store.drops.find((dr) => dr.id === body.dropId);
        if (!target) {
          return NextResponse.json({ error: "Drop period not found." }, { status: 404 });
        }
        store.active_drop_id = target.id;
        store.drop = target;

        // Ensure slots exist for this drop
        if (!store.slots.some((s) => s.drop_id === target.id)) {
          store.slots.push(...buildDefaultSlotsForDrop(target.id));
        }

        // Recalculate sold_qty for menu items strictly from this drop's orders
        const dropOrders = store.orders.filter(
          (o) => o.drop_id === target.id && o.payment_status !== "REFUNDED"
        );
        store.menu.forEach((m) => {
          m.sold_qty = dropOrders.reduce(
            (sum, ord) =>
              sum +
              ord.items
                .filter((it) => it.sku === m.sku)
                .reduce((s, it) => s + it.quantity, 0),
            0
          );
        });
        await saveStoreAsync(store);
        break;
      }

      case "ARCHIVE_DROP_PERIOD": {
        const target = store.drops.find((dr) => dr.id === (body.dropId || store.active_drop_id));
        if (!target) {
          return NextResponse.json({ error: "Drop period not found." }, { status: 404 });
        }
        target.status = "COMPLETED";
        target.archived_at = new Date().toISOString();
        const dropOrders = store.orders.filter((o) => o.drop_id === target.id);
        await writeWeeklyPeriodArchive(target, dropOrders);
        await saveStoreAsync(store);
        break;
      }

      case "DELETE_DROP_PERIOD": {
        if (store.drops.length <= 1) {
          return NextResponse.json(
            { error: "Cannot delete the only drop period." },
            { status: 400 }
          );
        }
        const hasOrders = store.orders.some((o) => o.drop_id === body.dropId);
        if (hasOrders) {
          return NextResponse.json(
            { error: "Cannot delete a week that already has orders. Archive it instead to preserve accounting history." },
            { status: 409 }
          );
        }
        store.drops = store.drops.filter((dr) => dr.id !== body.dropId);
        store.slots = store.slots.filter((sl) => sl.drop_id !== body.dropId);
        if (store.active_drop_id === body.dropId) {
          store.active_drop_id = store.drops[0].id;
          store.drop = store.drops[0];
        }
        await saveStoreAsync(store);
        break;
      }

      case "SET_DROP_STATUS": {
        const target = store.drops.find((dr) => dr.id === (body.dropId || store.active_drop_id));
        if (target) {
          target.status = body.status as DropStatus;
          if (target.id === store.active_drop_id) store.drop = target;
          await saveStoreAsync(store);
        }
        break;
      }

      case "SET_COMING_SOON": {
        const enabled = Boolean(body.enabled);
        const target = store.drops.find((dr) => dr.id === store.active_drop_id) || store.drop;
        target.coming_soon_enabled = enabled;
        if (typeof body.headline === "string" && body.headline.trim()) {
          target.coming_soon_headline = body.headline.trim();
        }
        if (typeof body.message === "string" && body.message.trim()) {
          target.coming_soon_message = body.message.trim();
        }
        store.drop = target;
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- PICKUP SLOTS CRUD ---------------- */
      case "CREATE_SLOT": {
        const s = body.slot || {};
        if (!s.label || !s.max_capacity) {
          return NextResponse.json(
            { error: "Slot label and max capacity are required." },
            { status: 400 }
          );
        }
        const dropId = String(s.drop_id || store.active_drop_id);
        const wave = s.wave === "DINNER" ? "DINNER" : "LUNCH";
        const newSlot: PickupSlot = {
          id: `slot-${Date.now().toString(36)}`,
          drop_id: dropId,
          tier: "KITCHEN_PICKUP",
          wave,
          label: String(s.label).trim(),
          window_start: String(s.window_start || (wave === "DINNER" ? "16:30" : "12:30")),
          window_end: String(s.window_end || (wave === "DINNER" ? "18:30" : "14:30")),
          max_capacity: Math.max(1, Number(s.max_capacity)),
          booked_count: 0,
          is_hidden: false,
        };
        store.slots.push(newSlot);
        await saveStoreAsync(store);
        break;
      }
      case "UPDATE_SLOT": {
        const s = body.slot || {};
        const target = store.slots.find((sl) => sl.id === s.id);
        if (!target) {
          return NextResponse.json({ error: "Pickup slot not found." }, { status: 404, headers: NO_STORE_HEADERS });
        }
        if (typeof s.label === "string" && s.label.trim()) target.label = s.label.trim();
        if (s.wave === "LUNCH" || s.wave === "DINNER") {
          target.wave = s.wave;
          if (!s.window_start) {
            target.window_start = s.wave === "DINNER" ? "16:30" : "12:30";
            target.window_end = s.wave === "DINNER" ? "18:30" : "14:30";
          }
        }
        if (typeof s.window_start === "string" && s.window_start.trim()) {
          target.window_start = s.window_start.trim();
        }
        if (typeof s.window_end === "string" && s.window_end.trim()) {
          target.window_end = s.window_end.trim();
        }
        if (typeof s.max_capacity === "number" && s.max_capacity >= 1) {
          target.max_capacity = Math.round(s.max_capacity);
        }
        if (typeof s.booked_count === "number" && s.booked_count >= 0) {
          target.booked_count = Math.round(s.booked_count);
        }
        if (typeof s.is_hidden === "boolean") target.is_hidden = s.is_hidden;
        await saveStoreAsync(store);
        break;
      }
      case "DELETE_SLOT": {
        const slotId = String(body.slotId || "");
        const beforeCount = store.slots.length;
        store.slots = store.slots.filter((sl) => sl.id !== slotId);
        if (store.slots.length === beforeCount) {
          return NextResponse.json(
            { error: "Pickup slot not found or already deleted." },
            { status: 404, headers: NO_STORE_HEADERS }
          );
        }
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- MENU ITEMS CRUD ---------------- */
      case "CREATE_MENU_ITEM": {
        const m = body.item || {};
        const name = String(m.name || "").trim();
        const sku = String(m.sku || `NSM-${String(store.menu.length + 1).padStart(2, "0")}`)
          .trim()
          .toUpperCase();
        if (!name || !m.base_price || Number(m.base_price) <= 0) {
          return NextResponse.json(
            { error: "Dish name and a valid CAD price (> $0) are required." },
            { status: 400 }
          );
        }
        if (store.menu.some((existing) => existing.sku.toUpperCase() === sku)) {
          return NextResponse.json(
            { error: `SKU "${sku}" already exists. Choose a unique SKU.` },
            { status: 409 }
          );
        }
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const newItem: MenuItem = {
          id: `item-${Date.now().toString(36)}`,
          sku,
          name,
          slug: `${slug}-${Date.now().toString(36).slice(-3)}`,
          tagline: String(m.tagline || "Fresh Small-Batch Craft").trim(),
          description: String(m.description || "").trim(),
          category: (["MAIN_BOX", "ADD_ON", "DESSERT"].includes(m.category)
            ? m.category
            : "MAIN_BOX") as MenuCategory,
          base_price: Number(m.base_price),
          protein_grams: Math.max(0, Math.round(Number(m.protein_grams || 0))),
          carbs_grams: Math.max(0, Math.round(Number(m.carbs_grams || 0))),
          fat_grams: Math.max(0, Math.round(Number(m.fat_grams || 0))),
          calories:
            m.auto_calc_calories !== false
              ? calculateExactCalories(
                  Math.round(Number(m.protein_grams || 0)),
                  Math.round(Number(m.carbs_grams || 0)),
                  Math.round(Number(m.fat_grams || 0))
                )
              : Math.max(0, Math.round(Number(m.calories || 0))),
          servings_per_box: Math.max(1, Number(m.servings_per_box || 2)),
          vessel_type: "VENTED_CLAMSHELL",
          vessel_label: String(m.vessel_label || "Vented Heat-Retaining Box").trim(),
          prep_weights_grams: { [`${name} Batch Unit`]: 1 },
          reheating_instructions: String(
            m.reheating_instructions || "Warm gently in a 400°F oven for 4–5 minutes."
          ).trim(),
          image_url: String(m.image_url || "/images/nsm-01-kabab-bowl-real.jpg").trim(),
          serving_style: String(m.serving_style || "Served Hot • Ready to Eat").trim(),
          halal_available: Boolean(m.halal_available),
          allergens: String(m.allergens || "").trim() || undefined,
          is_active: m.is_active !== false,
          sort_order: store.menu.length + 1,
          initial_cap: Math.max(0, Number(m.initial_cap ?? 12)),
          sold_qty: 0,
          protein_choices: m.enable_protein_choices
            ? ["Beef & Chicken", "Charred Beef", "Saffron Chicken"]
            : undefined,
        };
        store.menu.push(newItem);
        await saveStoreAsync(store);
        break;
      }
      case "UPDATE_MENU_ITEM": {
        const m = body.item || {};
        const target = store.menu.find((it) => it.id === m.id || it.sku === m.sku);
        if (!target) {
          return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
        }
        if (typeof m.name === "string" && m.name.trim()) target.name = m.name.trim();
        if (typeof m.sku === "string" && m.sku.trim()) target.sku = m.sku.trim().toUpperCase();
        if (typeof m.tagline === "string") target.tagline = m.tagline.trim();
        if (typeof m.description === "string") target.description = m.description.trim();
        if (["MAIN_BOX", "ADD_ON", "DESSERT"].includes(m.category)) {
          target.category = m.category as MenuCategory;
        }
        if (typeof m.base_price === "number" && m.base_price > 0) target.base_price = m.base_price;
        let macrosChanged = false;
        if (typeof m.protein_grams === "number" && m.protein_grams >= 0) {
          if (Math.round(m.protein_grams) !== target.protein_grams) macrosChanged = true;
          target.protein_grams = Math.round(m.protein_grams);
        }
        if (typeof m.carbs_grams === "number" && m.carbs_grams >= 0) {
          if (Math.round(m.carbs_grams) !== target.carbs_grams) macrosChanged = true;
          target.carbs_grams = Math.round(m.carbs_grams);
        }
        if (typeof m.fat_grams === "number" && m.fat_grams >= 0) {
          if (Math.round(m.fat_grams) !== target.fat_grams) macrosChanged = true;
          target.fat_grams = Math.round(m.fat_grams);
        }
        if (m.protein_choice_macros && typeof m.protein_choice_macros === "object") {
          target.protein_choice_macros = m.protein_choice_macros;
        } else if (macrosChanged) {
          // Clear old static per-choice overrides so dynamic macro deltas recalculate cleanly from the new base macros
          target.protein_choice_macros = undefined;
        }
        if (m.auto_calc_calories === true) {
          target.calories = calculateExactCalories(
            target.protein_grams,
            target.carbs_grams,
            target.fat_grams
          );
        } else if (typeof m.calories === "number" && m.calories >= 0) {
          target.calories = Math.round(m.calories);
        }
        if (typeof m.servings_per_box === "number" && m.servings_per_box >= 1) {
          target.servings_per_box = m.servings_per_box;
        }
        if (typeof m.initial_cap === "number" && m.initial_cap >= 0) {
          target.initial_cap = m.initial_cap;
        }
        if (typeof m.sold_qty === "number" && m.sold_qty >= 0) target.sold_qty = m.sold_qty;
        if (typeof m.vessel_label === "string" && m.vessel_label.trim()) {
          target.vessel_label = m.vessel_label.trim();
        }
        if (typeof m.reheating_instructions === "string") {
          target.reheating_instructions = m.reheating_instructions.trim();
        }
        if (typeof m.image_url === "string" && m.image_url.trim()) {
          target.image_url = m.image_url.trim();
        }
        if (typeof m.is_active === "boolean") target.is_active = m.is_active;
        if (typeof m.enable_protein_choices === "boolean") {
          target.protein_choices = m.enable_protein_choices
            ? target.protein_choices?.length
              ? target.protein_choices
              : ["Beef & Chicken", "Charred Beef", "Saffron Chicken"]
            : undefined;
        }
        if (typeof m.serving_style === "string") target.serving_style = m.serving_style.trim();
        if (typeof m.halal_available === "boolean") target.halal_available = m.halal_available;
        if (typeof m.allergens === "string") target.allergens = m.allergens.trim();
        await saveStoreAsync(store);
        break;
      }
      case "DELETE_MENU_ITEM": {
        store.menu = store.menu.filter((it) => it.id !== body.id);
        await saveStoreAsync(store);
        break;
      }
      case "TOGGLE_SKU_SOLDOUT": {
        const item = store.menu.find((m) => m.sku === body.sku || m.id === body.id);
        if (item) {
          item.sold_qty =
            item.sold_qty >= item.initial_cap
              ? Math.max(0, item.initial_cap - 5)
              : item.initial_cap;
          await saveStoreAsync(store);
        }
        break;
      }

      /* ---------------- ORDERS CRUD ---------------- */
      case "CREATE_MANUAL_ORDER": {
        const o = body.order || {};
        const created = await reserveAndCreateOrder({
          customer_name: String(o.customer_name || ""),
          customer_phone: String(o.customer_phone || ""),
          customer_email: String(o.customer_email || "vmnasims@gmail.com"),
          fulfillment_type: (o.fulfillment_type || "KITCHEN_PICKUP") as FulfillmentType,
          pickup_slot_id: o.pickup_slot_id || undefined,
          delivery_address: o.delivery_address || undefined,
          postal_code: o.postal_code || undefined,
          customer_notes: o.customer_notes || undefined,
          sms_opt_in: true,
          payment_provider: "SQUARE",
          payment_status: (o.payment_status || "PAID") as PaymentStatus,
          bypass_live_check: true,
          items: Array.isArray(o.items) ? o.items : [],
        });
        if (!created.ok) {
          return NextResponse.json({ error: created.error }, { status: 400 });
        }
        const refreshed = await getStoreAsync();
        return NextResponse.json(computeAdminSnapshot(refreshed));
      }
      case "UPDATE_ORDER": {
        const o = body.order || {};
        const target = store.orders.find((ord) => ord.id === o.id);
        if (!target) {
          return NextResponse.json({ error: "Order not found." }, { status: 404 });
        }
        if (typeof o.customer_name === "string" && o.customer_name.trim()) {
          target.customer_name = o.customer_name.trim();
        }
        if (typeof o.customer_phone === "string" && o.customer_phone.trim()) {
          target.customer_phone = o.customer_phone.trim();
        }
        if (typeof o.customer_email === "string" && o.customer_email.trim()) {
          target.customer_email = o.customer_email.trim();
        }
        if (typeof o.fulfillment_type === "string") {
          target.fulfillment_type = o.fulfillment_type as FulfillmentType;
        }
        if (typeof o.pickup_slot_id === "string") {
          const slot = store.slots.find((sl) => sl.id === o.pickup_slot_id);
          target.pickup_slot_id = slot?.id;
          target.pickup_slot_label = slot?.label;
        }
        if (typeof o.delivery_address === "string") {
          target.delivery_address = o.delivery_address.trim();
        }
        if (typeof o.postal_code === "string") {
          target.postal_code = o.postal_code.trim().toUpperCase();
        }
        if (typeof o.payment_status === "string") {
          target.payment_status = o.payment_status as PaymentStatus;
        }
        if (typeof o.kitchen_status === "string") {
          target.kitchen_status = o.kitchen_status as KitchenStatus;
        }
        if (typeof o.curbside_arrived === "boolean") {
          target.curbside_arrived = o.curbside_arrived;
        }
        if (typeof o.customer_notes === "string") {
          target.customer_notes = o.customer_notes.trim();
        }
        await saveStoreAsync(store);
        break;
      }
      case "DELETE_ORDER": {
        const existing = store.orders.find((ord) => ord.id === body.orderId);
        if (existing) {
          for (const item of existing.items) {
            const sku = store.menu.find((m) => m.sku === item.sku);
            if (sku && existing.drop_id === store.active_drop_id) {
              sku.sold_qty = Math.max(0, sku.sold_qty - item.quantity);
            }
          }
          if (existing.fulfillment_type === "ZONE_DELIVERY") {
            const d = store.drops.find((dr) => dr.id === existing.drop_id);
            if (d) d.booked_delivery_stops = Math.max(0, d.booked_delivery_stops - 1);
          } else if (existing.pickup_slot_id) {
            const slot = store.slots.find((s) => s.id === existing.pickup_slot_id);
            if (slot) {
              slot.booked_count = Math.max(0, slot.booked_count - 1);
              slot.is_hidden = false;
            }
          }
          store.orders = store.orders.filter((ord) => ord.id !== body.orderId);
          await saveStoreAsync(store);
        }
        break;
      }
      case "ADVANCE_KITCHEN_STATUS": {
        const ord = store.orders.find((o) => o.id === body.orderId);
        if (ord) {
          ord.kitchen_status = body.kitchenStatus as KitchenStatus;
          await saveStoreAsync(store);
        }
        break;
      }
      case "SIMULATE_CURBSIDE_HERE": {
        if (body.phone) {
          await markCurbsideArrivedByPhone(body.phone);
          const refreshed = await getStoreAsync();
          return NextResponse.json(computeAdminSnapshot(refreshed));
        }
        break;
      }

      /* ---------------- WAITLIST CRUD & VIP EMAIL BLAST ---------------- */
      case "SEND_VIP_EMAIL_BLAST": {
        const mode = (["MENU_PREVIEW", "VIP_EARLY_ACCESS", "CUSTOM"].includes(body.mode)
          ? body.mode
          : "MENU_PREVIEW") as VipBlastMode;
        const testOnly = Boolean(body.testOnly);
        const customSubject =
          typeof body.customSubject === "string" ? body.customSubject.trim().slice(0, 140) : undefined;
        const customMessage =
          typeof body.customMessage === "string" ? body.customMessage.trim().slice(0, 2000) : undefined;

        const vipUrl = buildVipAccessUrl(store.drop.id);
        const blastResult = await sendVipEmailBlast({
          mode,
          drop: store.drop,
          menu: store.menu,
          recipients: store.waitlist,
          vipUrl,
          customSubject,
          customMessage,
          testOnly,
        });

        if (!blastResult.ok) {
          return NextResponse.json(
            { error: blastResult.error || "Could not send VIP email blast." },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }

        if (!testOnly && blastResult.sentCount > 0) {
          const stamp = new Date().toISOString();
          store.waitlist.forEach((w) => {
            if (w.status === "ACTIVE" && w.email) {
              w.last_notified_at = stamp;
            }
          });
          await saveStoreAsync(store);
        }

        return NextResponse.json(
          {
            ...computeAdminSnapshot(store),
            blastResult,
          },
          { headers: NO_STORE_HEADERS }
        );
      }
      case "ADD_WAITLIST_ENTRY": {
        const w = body.subscriber || {};
        await addWaitlistSubscriber({
          first_name: w.first_name,
          phone_e164: String(w.phone_e164 || ""),
          email: String(w.email || ""),
          preferred_zone: w.preferred_zone || "NW",
        });
        const refreshed = await getStoreAsync();
        return NextResponse.json(computeAdminSnapshot(refreshed));
      }
      case "DELETE_WAITLIST_ENTRY": {
        store.waitlist = store.waitlist.filter((w) => w.id !== body.id);
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- SYNC V2.0 LAUNCH MENU, DUAL WAVES & CLEAN DATA ---------------- */
      case "UPGRADE_TO_V2_LAUNCH_MENU": {
        const freshDrop = buildLaunchDropConfig();
        // Preserve coming_soon_enabled if already toggled on!
        freshDrop.coming_soon_enabled = Boolean(store.drop.coming_soon_enabled);
        store.active_drop_id = freshDrop.id;
        store.drops = [freshDrop];
        store.drop = freshDrop;
        store.menu = structuredClone(LAUNCH_MENU_V2);
        store.slots = buildDefaultSlotsV2(freshDrop.id);
        if (body.clearDemoOrders !== false) {
          store.orders = [];
          store.feedback = [];
        }
        if (body.clearDemoWaitlist) {
          store.waitlist = [];
        }
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- RESET DEMO DATA (GO LIVE CLEAN) ---------------- */
      case "RESET_TO_CLEAN_PRODUCTION": {
        store.orders = [];
        store.waitlist = [];
        store.feedback = [];
        store.menu.forEach((m) => {
          m.sold_qty = 0;
        });
        store.slots.forEach((s) => {
          s.booked_count = 0;
          s.is_hidden = false;
        });
        store.drops.forEach((d) => {
          d.booked_delivery_stops = 0;
        });
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- BACKUP RESTORE ---------------- */
      case "IMPORT_BACKUP": {
        const snap = body.snapshot as DropStoreSnapshot;
        if (!snap || !Array.isArray(snap.menu) || !Array.isArray(snap.orders)) {
          return NextResponse.json(
            { error: "Invalid backup JSON structure." },
            { status: 400 }
          );
        }
        await saveStoreAsync(snap);
        return NextResponse.json(computeAdminSnapshot(snap));
      }

      default:
        return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
    }

    return NextResponse.json(computeAdminSnapshot(store), { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Admin action failed." }, { status: 400, headers: NO_STORE_HEADERS });
  }
}
