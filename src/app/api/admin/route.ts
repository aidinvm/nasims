import { NextRequest, NextResponse } from "next/server";
import {
  addWaitlistSubscriber,
  getStoreAsync,
  markCurbsideArrivedByPhone,
  reserveAndCreateOrder,
  saveStoreAsync,
} from "@/lib/store";
import { getStorageMode } from "@/lib/persistence";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import {
  DropStatus,
  DropStoreSnapshot,
  FulfillmentType,
  KitchenStatus,
  MenuCategory,
  MenuItem,
  PaymentProviderId,
  PaymentStatus,
  PickupSlot,
  ProteinOption,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function computeAdminSnapshot(store: DropStoreSnapshot) {
  const paidOrders = store.orders.filter((o) => o.payment_status === "PAID");
  const grossRevenue = Number(
    paidOrders.reduce((acc, o) => acc + o.total_paid, 0).toFixed(2)
  );
  const aov =
    paidOrders.length > 0 ? Number((grossRevenue / paidOrders.length).toFixed(2)) : 0;

  const prepTotals: Record<string, number> = {};
  const packagingCounts: Record<string, number> = {};

  for (const order of paidOrders) {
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

  return {
    storageMode: getStorageMode(),
    drop: store.drop,
    menu: [...store.menu].sort((a, b) => a.sort_order - b.sort_order),
    slots: store.slots,
    orders: store.orders,
    waitlist: store.waitlist,
    feedback: store.feedback,
    telemetry: {
      grossRevenue,
      aov,
      aovTarget: 55,
      paidOrderCount: paidOrders.length,
      totalOrderCount: store.orders.length,
      totalProteinKg: Number(
        (paidOrders.reduce((acc, o) => acc + o.total_protein_grams, 0) / 1000).toFixed(2)
      ),
      remainingMainBoxes: store.menu
        .filter((m) => m.category === "MAIN_BOX" && m.is_active)
        .reduce((acc, m) => acc + Math.max(0, m.initial_cap - m.sold_qty), 0),
    },
    prepTotals,
    packagingCounts,
  };
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = await getStoreAsync();
  return NextResponse.json(computeAdminSnapshot(store));
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const store = await getStoreAsync();

    switch (body.action) {
      /* ---------------- DROP SETTINGS ---------------- */
      case "SET_DROP_STATUS": {
        store.drop.status = body.status as DropStatus;
        await saveStoreAsync(store);
        break;
      }
      case "UPDATE_DROP_CONFIG": {
        const d = body.drop || {};
        if (typeof d.title === "string" && d.title.trim()) store.drop.title = d.title.trim();
        if (typeof d.status === "string") store.drop.status = d.status as DropStatus;
        if (typeof d.service_date_label === "string" && d.service_date_label.trim()) {
          store.drop.service_date_label = d.service_date_label.trim();
        }
        if (typeof d.pickup_location_label === "string" && d.pickup_location_label.trim()) {
          store.drop.pickup_location_label = d.pickup_location_label.trim();
        }
        if (typeof d.drop_opens_at === "string" && d.drop_opens_at) {
          store.drop.drop_opens_at = d.drop_opens_at;
        }
        if (typeof d.drop_closes_at === "string" && d.drop_closes_at) {
          store.drop.drop_closes_at = d.drop_closes_at;
        }
        if (typeof d.weekly_box_cap === "number" && d.weekly_box_cap > 0) {
          store.drop.weekly_box_cap = d.weekly_box_cap;
        }
        if (typeof d.max_delivery_stops === "number" && d.max_delivery_stops >= 0) {
          store.drop.max_delivery_stops = d.max_delivery_stops;
        }
        if (typeof d.free_delivery_threshold === "number" && d.free_delivery_threshold >= 0) {
          store.drop.free_delivery_threshold = d.free_delivery_threshold;
        }
        if (typeof d.flat_delivery_fee === "number" && d.flat_delivery_fee >= 0) {
          store.drop.flat_delivery_fee = d.flat_delivery_fee;
        }
        if (typeof d.active_payment_provider === "string") {
          store.drop.active_payment_provider = d.active_payment_provider as PaymentProviderId;
        }
        await saveStoreAsync(store);
        break;
      }
      case "CLONE_NEXT_DROP": {
        store.drop.drop_number += 1;
        store.drop.title = `Batch #0${store.drop.drop_number} — Saturday Afternoon Drop`;
        store.drop.status = "WAITLIST";
        store.drop.booked_delivery_stops = 0;
        store.menu.forEach((m) => {
          m.sold_qty = 0;
        });
        store.slots.forEach((s) => {
          s.booked_count = 0;
          s.is_hidden = false;
        });
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- PICKUP SLOTS CRUD ---------------- */
      case "CREATE_SLOT": {
        const s = body.slot || {};
        if (!s.label || !s.max_capacity) {
          return NextResponse.json({ error: "Slot label and max capacity are required." }, { status: 400 });
        }
        const newSlot: PickupSlot = {
          id: `slot-${Date.now().toString(36)}`,
          drop_id: store.drop.id,
          tier: s.tier === "VIP_NW_EXPRESS" ? "VIP_NW_EXPRESS" : "KITCHEN_PICKUP",
          label: String(s.label).trim(),
          window_start: String(s.window_start || "12:30"),
          window_end: String(s.window_end || "13:15"),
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
          return NextResponse.json({ error: "Pickup slot not found." }, { status: 404 });
        }
        if (typeof s.label === "string" && s.label.trim()) target.label = s.label.trim();
        if (typeof s.max_capacity === "number" && s.max_capacity >= 1) {
          target.max_capacity = s.max_capacity;
        }
        if (typeof s.booked_count === "number" && s.booked_count >= 0) {
          target.booked_count = s.booked_count;
        }
        if (typeof s.is_hidden === "boolean") target.is_hidden = s.is_hidden;
        await saveStoreAsync(store);
        break;
      }
      case "DELETE_SLOT": {
        store.slots = store.slots.filter((sl) => sl.id !== body.slotId);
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
          protein_grams: Math.max(0, Number(m.protein_grams || 0)),
          calories: Math.max(0, Number(m.calories || 0)),
          carbs_grams: Math.max(0, Number(m.carbs_grams || 0)),
          fat_grams: Math.max(0, Number(m.fat_grams || 0)),
          servings_per_box: Math.max(1, Number(m.servings_per_box || 2)),
          vessel_type: "VENTED_CLAMSHELL",
          vessel_label: String(m.vessel_label || "Vented Heat-Retaining Box").trim(),
          prep_weights_grams: { [`${name} Batch Unit`]: 1 },
          reheating_instructions: String(
            m.reheating_instructions || "Warm gently in a 400°F oven for 4–5 minutes."
          ).trim(),
          image_url: String(m.image_url || "/images/nsm-01-steak-frites.jpg").trim(),
          is_active: m.is_active !== false,
          sort_order: store.menu.length + 1,
          initial_cap: Math.max(0, Number(m.initial_cap ?? 12)),
          sold_qty: 0,
          protein_choices: m.enable_protein_choices
            ? (["Beef & Chicken", "Beef", "Chicken"] as ProteinOption[])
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
        if (typeof m.base_price === "number" && m.base_price > 0) {
          target.base_price = m.base_price;
        }
        if (typeof m.protein_grams === "number" && m.protein_grams >= 0) {
          target.protein_grams = m.protein_grams;
        }
        if (typeof m.calories === "number" && m.calories >= 0) target.calories = m.calories;
        if (typeof m.carbs_grams === "number" && m.carbs_grams >= 0) {
          target.carbs_grams = m.carbs_grams;
        }
        if (typeof m.fat_grams === "number" && m.fat_grams >= 0) target.fat_grams = m.fat_grams;
        if (typeof m.servings_per_box === "number" && m.servings_per_box >= 1) {
          target.servings_per_box = m.servings_per_box;
        }
        if (typeof m.initial_cap === "number" && m.initial_cap >= 0) {
          target.initial_cap = m.initial_cap;
        }
        if (typeof m.sold_qty === "number" && m.sold_qty >= 0) {
          target.sold_qty = m.sold_qty;
        }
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
            ? ["Beef & Chicken", "Beef", "Chicken"]
            : undefined;
        }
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
          // Restore stock & slot count when deleting an order
          for (const item of existing.items) {
            const sku = store.menu.find((m) => m.sku === item.sku);
            if (sku) sku.sold_qty = Math.max(0, sku.sold_qty - item.quantity);
          }
          if (existing.fulfillment_type === "ZONE_DELIVERY") {
            store.drop.booked_delivery_stops = Math.max(
              0,
              store.drop.booked_delivery_stops - 1
            );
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

      /* ---------------- WAITLIST CRUD ---------------- */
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
      case "SEND_WAITLIST_BLAST": {
        const now = new Date().toISOString();
        store.waitlist.forEach((w) => {
          if (w.status === "ACTIVE") w.last_notified_at = now;
        });
        await saveStoreAsync(store);
        break;
      }

      /* ---------------- BACKUP RESTORE ---------------- */
      case "IMPORT_BACKUP": {
        const snap = body.snapshot as DropStoreSnapshot;
        if (
          !snap ||
          !snap.drop ||
          !Array.isArray(snap.menu) ||
          !Array.isArray(snap.orders) ||
          !Array.isArray(snap.slots)
        ) {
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

    return NextResponse.json(computeAdminSnapshot(store));
  } catch {
    return NextResponse.json({ error: "Admin action failed." }, { status: 400 });
  }
}
