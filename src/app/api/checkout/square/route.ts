import { NextRequest, NextResponse } from "next/server";
import { getStoreAsync, reserveAndCreateOrder, saveStoreAsync } from "@/lib/store";
import { createSquarePaymentLink, getSquareConfig } from "@/lib/square";
import { sendOrderConfirmationEmails } from "@/lib/email";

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
      vip_token,
      items,
    } = body;

    if (!customer_name || !customer_phone || !customer_email) {
      return NextResponse.json(
        { error: "Name, mobile number, and email are required for Saturday handoff alerts." },
        { status: 400 }
      );
    }

    const squareCfg = getSquareConfig();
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
      payment_provider: "SQUARE",
      payment_status: "PENDING",
      vip_token: typeof vip_token === "string" ? vip_token : undefined,
      items: Array.isArray(items) ? items : [],
    });

    if (!result.ok || !result.order) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    const store = await getStoreAsync();

    if (squareCfg.isConfigured) {
      const origin = req.nextUrl.origin || "https://nasims.ca";
      const linkResult = await createSquarePaymentLink({
        orderNumber: result.order.order_number,
        customerEmail: result.order.customer_email,
        customerPhone: result.order.customer_phone,
        lineItems: result.order.items.map((oi) => ({
          name: oi.protein_choice ? `${oi.name} (${oi.protein_choice})` : oi.name,
          quantity: oi.quantity,
          unitPriceCad: oi.unit_price,
        })),
        deliveryFeeCad: result.order.delivery_fee,
        gstAmountCad: result.order.gst_amount,
        redirectUrl: `${origin}/?order=${encodeURIComponent(result.order.order_number)}&paid=1`,
      });

      if (linkResult.ok && linkResult.checkoutUrl) {
        const persisted = store.orders.find((o) => o.id === result.order!.id);
        if (persisted) {
          persisted.payment_status = "PENDING";
          persisted.payment_reference =
            linkResult.paymentLinkId || persisted.payment_reference;
          await saveStoreAsync(store);
        }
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

    const reheatingGuides = result.order.items
      .map((oi) => {
        const sku = store.menu.find((m) => m.sku === oi.sku);
        return sku
          ? { sku: sku.sku, name: sku.name, instructions: sku.reheating_instructions }
          : null;
      })
      .filter((g): g is { sku: string; name: string; instructions: string } => Boolean(g));

    const emailSent = await sendOrderConfirmationEmails({
      order: result.order,
      serviceDateLabel: store.drop.service_date_label,
      pickupLocationLabel: store.drop.pickup_location_label,
      reheatingGuides,
    });

    return NextResponse.json(
      {
        mode: "SQUARE_PREVIEW",
        order: result.order,
        reheatingGuides,
        emailSent,
        pickupLocationLabel: store.drop.pickup_location_label,
        serviceDateLabel: store.drop.service_date_label,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Invalid Square checkout request." }, { status: 400 });
  }
}
