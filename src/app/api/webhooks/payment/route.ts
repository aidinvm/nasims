import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import { getSquareConfig, verifySquareWebhookSignature } from "@/lib/square";

/**
 * Square Canada Webhook Handler (`payment.completed`, `payment.updated`, `refund.created`)
 * Verifies `x-square-hmacsha256-signature` when SQUARE_WEBHOOK_SIGNATURE_KEY is configured.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-square-hmacsha256-signature");
  const cfg = getSquareConfig();

  if (cfg.webhookSignatureKey) {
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
  }

  try {
    const payload = JSON.parse(rawBody);
    const eventType = String(payload?.type || "");
    const paymentObj = payload?.data?.object?.payment;
    const referenceId =
      paymentObj?.reference_id || payload?.data?.object?.order_created?.order_id;

    if (eventType === "payment.completed" || eventType === "payment.updated") {
      const store = getStore();
      const order = store.orders.find(
        (o) =>
          o.order_number === referenceId ||
          o.payment_reference === paymentObj?.order_id
      );
      if (order && paymentObj?.status === "COMPLETED") {
        order.payment_status = "PAID";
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
