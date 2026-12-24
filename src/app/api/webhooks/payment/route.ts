import { NextRequest, NextResponse } from "next/server";
import { getStoreAsync, saveStoreAsync } from "@/lib/store";
import { getSquareConfig, verifySquareWebhookSignature } from "@/lib/square";
import { sendOrderConfirmationEmails } from "@/lib/email";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-square-hmacsha256-signature");
  const cfg = getSquareConfig();

  if (!cfg.webhookSignatureKey) {
    return NextResponse.json(
      { error: "Square webhook signature key not configured" },
      { status: 503 }
    );
  }

  const notificationUrl =
    process.env.SQUARE_WEBHOOK_NOTIFICATION_URL ||
    "https://nasims.ca/api/webhooks/payment";
  const valid = verifySquareWebhookSignature({
    notificationUrl,
    rawBody,
    signatureHeader: signature,
  });
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid Square webhook signature" },
      { status: 401 }
    );
  }

  try {
    const payload = JSON.parse(rawBody);
    const eventType = String(payload?.type || "");
    const paymentObj = payload?.data?.object?.payment;
    const referenceId =
      paymentObj?.reference_id || payload?.data?.object?.order_created?.order_id;

    if (eventType === "payment.completed" || eventType === "payment.updated") {
      const store = await getStoreAsync();
      const order = store.orders.find(
        (o) =>
          o.order_number === referenceId ||
          o.payment_reference === paymentObj?.order_id
      );
      if (order && paymentObj?.status === "COMPLETED" && order.payment_status !== "PAID") {
        order.payment_status = "PAID";
        await saveStoreAsync(store);

        const reheatingGuides = order.items
          .map((oi) => {
            const sku = store.menu.find((m) => m.sku === oi.sku);
            return sku
              ? { sku: sku.sku, name: sku.name, instructions: sku.reheating_instructions }
              : null;
          })
          .filter((g): g is { sku: string; name: string; instructions: string } => Boolean(g));

        await sendOrderConfirmationEmails({
          order,
          serviceDateLabel: store.drop.service_date_label,
          pickupLocationLabel: store.drop.pickup_location_label,
          reheatingGuides,
        });
      }
    }

    return NextResponse.json({
      received: true,
      provider: "SQUARE",
      eventType,
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 });
  }
}
