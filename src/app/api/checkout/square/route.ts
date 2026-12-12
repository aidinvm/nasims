import { NextRequest, NextResponse } from "next/server";
import { getStore, reserveAndCreateOrder } from "@/lib/store";
import { createSquarePaymentLink, getSquareConfig } from "@/lib/square";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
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
      items,
    } = body;

    if (!customer_name || !customer_phone || !customer_email) {
      return NextResponse.json(
        { error: "Name, mobile number, and email are required for Saturday handoff alerts." },
        { status: 400 }
      );
    }

    const result = reserveAndCreateOrder({
      customer_name,
      customer_phone,
      customer_email,
      fulfillment_type,
      pickup_slot_id,
      delivery_address,
      postal_code,
      customer_notes,
      sms_opt_in: sms_opt_in !== false,
      payment_provider: "SQUARE",
      items: Array.isArray(items) ? items : [],
    });

    if (!result.ok || !result.order) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const store = getStore();
    const squareCfg = getSquareConfig();

    // If Square Canada credentials are configured in Vercel env vars, create a live Square Checkout Payment Link
    if (squareCfg.isConfigured) {
      const origin = req.nextUrl.origin || "https://nasims.ca";
      const linkResult = await createSquarePaymentLink({
        orderNumber: result.order.order_number,
        customerEmail: result.order.customer_email,
        customerPhone: result.order.customer_phone,
        lineItems: result.order.items.map((oi) => ({
          name: oi.name,
          quantity: oi.quantity,
          unitPriceCad: oi.unit_price,
          note: Object.values(oi.selected_modifiers).join(" • "),
        })),
        deliveryFeeCad: result.order.delivery_fee,
        gstAmountCad: result.order.gst_amount,
        redirectUrl: `${origin}/?order=${encodeURIComponent(result.order.order_number)}&paid=1`,
      });

      if (linkResult.ok && linkResult.checkoutUrl) {
        result.order.payment_status = "PENDING";
        result.order.payment_reference = linkResult.paymentLinkId || result.order.payment_reference;
        return NextResponse.json(
          {
            mode: "SQUARE_LIVE",
            checkoutUrl: linkResult.checkoutUrl,
            order: result.order,
          },
          { status: 201 }
        );
      }
    }

    // Otherwise complete in Square Preview mode with instant branded receipt & reheating guide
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
        mode: "SQUARE_PREVIEW",
        order: result.order,
        reheatingGuides,
        commissaryAddress: store.drop.commissary_address,
        serviceDateLabel: store.drop.service_date_label,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid Square checkout request." }, { status: 400 });
  }
}
