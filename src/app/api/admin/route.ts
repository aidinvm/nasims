import { NextRequest, NextResponse } from "next/server";
import {
  getStore,
  markCurbsideArrivedByPhone,
  updateOrderKitchenStatus,
} from "@/lib/store";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { DropStatus, KitchenStatus, PaymentProviderId } from "@/lib/types";

export const dynamic = "force-dynamic";

function computeAdminSnapshot() {
  const store = getStore();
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
    drop: store.drop,
    menu: store.menu,
    slots: store.slots,
    orders: store.orders,
    waitlist: store.waitlist,
    feedback: store.feedback,
    telemetry: {
      grossRevenue,
      aov,
      aovTarget: 55,
      paidOrderCount: paidOrders.length,
      totalProteinKg: Number(
        (paidOrders.reduce((acc, o) => acc + o.total_protein_grams, 0) / 1000).toFixed(2)
      ),
      remainingMainBoxes: store.menu
        .filter((m) => m.category === "MAIN_BOX")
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
  return NextResponse.json(computeAdminSnapshot());
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const store = getStore();

    switch (body.action) {
      case "SET_DROP_STATUS": {
        store.drop.status = body.status as DropStatus;
        break;
      }
      case "CLONE_NEXT_DROP": {
        store.drop.drop_number += 1;
        store.drop.title = `Batch #0${store.drop.drop_number} — Scheduled Next Week`;
        store.drop.status = "WAITLIST";
        store.drop.booked_delivery_stops = 0;
        store.menu.forEach((m) => {
          m.sold_qty = 0;
        });
        store.slots.forEach((s) => {
          s.booked_count = 0;
          s.is_hidden = false;
        });
        break;
      }
      case "TOGGLE_SKU_SOLDOUT": {
        const item = store.menu.find((m) => m.sku === body.sku);
        if (item) {
          if (item.sold_qty >= item.initial_cap) {
            item.sold_qty = Math.max(0, item.initial_cap - 5);
          } else {
            item.sold_qty = item.initial_cap;
          }
        }
        break;
      }
      case "UPDATE_SKU": {
        const item = store.menu.find((m) => m.sku === body.sku);
        if (item) {
          if (typeof body.base_price === "number" && body.base_price > 0) {
            item.base_price = body.base_price;
          }
          if (typeof body.initial_cap === "number" && body.initial_cap >= item.sold_qty) {
            item.initial_cap = body.initial_cap;
          }
          if (typeof body.protein_grams === "number" && body.protein_grams > 0) {
            item.protein_grams = body.protein_grams;
          }
        }
        break;
      }
      case "ADVANCE_KITCHEN_STATUS": {
        updateOrderKitchenStatus(body.orderId, body.kitchenStatus as KitchenStatus);
        break;
      }
      case "REFUND_ORDER": {
        const order = store.orders.find((o) => o.id === body.orderId);
        if (order) {
          order.payment_status = "REFUNDED";
        }
        break;
      }
      case "SIMULATE_CURBSIDE_HERE": {
        if (body.phone) {
          markCurbsideArrivedByPhone(body.phone);
        }
        break;
      }
      case "SEND_WAITLIST_BLAST": {
        const now = new Date().toISOString();
        store.waitlist.forEach((w) => {
          if (w.status === "ACTIVE") w.last_notified_at = now;
        });
        break;
      }
      case "SET_PAYMENT_PROVIDER": {
        store.drop.active_payment_provider = body.provider as PaymentProviderId;
        break;
      }
      default:
        return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
    }

    return NextResponse.json(computeAdminSnapshot());
  } catch {
    return NextResponse.json({ error: "Admin action failed." }, { status: 400 });
  }
}
