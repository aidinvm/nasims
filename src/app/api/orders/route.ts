import { NextRequest, NextResponse } from "next/server";
import { getStoreAsync, reserveAndCreateOrder } from "@/lib/store";
import { isAdminAuthenticated } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = await getStoreAsync();
  return NextResponse.json({ orders: store.orders });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      { error: "Unauthorized. Use /api/checkout/square for public orders." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const {
      customer_name,
      customer_phone,
      customer_email,
      fulfillment_type,
      pickup_slot_id,
      delivery_address,
      postal_code,
      customer_notes,
      sms_opt_in,
      payment_provider,
      items,
    } = body;

    if (!customer_name || !customer_phone || !customer_email) {
      return NextResponse.json(
        { error: "Name, mobile number, and email are required for Saturday handoff alerts." },
        { status: 400 }
      );
    }

    const result = await reserveAndCreateOrder({
      customer_name,
      customer_phone,
      customer_email,
      fulfillment_type,
      pickup_slot_id,
      delivery_address,
      postal_code,
      customer_notes,
      sms_opt_in: sms_opt_in !== false,
      payment_provider,
      items: Array.isArray(items) ? items : [],
    });

    if (!result.ok || !result.order) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const store = await getStoreAsync();
    const reheatingGuides = result.order.items
      .map((oi) => {
        const sku = store.menu.find((m) => m.sku === oi.sku);
        return sku
          ? { sku: sku.sku, name: sku.name, instructions: sku.reheating_instructions }
          : null;
      })
      .filter(Boolean);

    return NextResponse.json(
      {
        order: result.order,
        reheatingGuides,
        pickupLocationLabel: store.drop.pickup_location_label,
        serviceDateLabel: store.drop.service_date_label,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid checkout payload." }, { status: 400 });
  }
}
