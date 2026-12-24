import crypto from "crypto";

export interface SquareConfig {
  accessToken: string | null;
  locationId: string | null;
  webhookSignatureKey: string | null;
  environment: "sandbox" | "production";
  baseUrl: string;
  isConfigured: boolean;
}

export function getSquareConfig(): SquareConfig {
  const accessToken = process.env.SQUARE_ACCESS_TOKEN?.trim() || null;
  const locationId = process.env.SQUARE_LOCATION_ID?.trim() || null;
  const webhookSignatureKey =
    process.env.SQUARE_WEBHOOK_SIGNATURE_KEY?.trim() || null;
  const environment =
    process.env.SQUARE_ENVIRONMENT === "sandbox" ? "sandbox" : "production";
  const baseUrl =
    environment === "sandbox"
      ? "https://connect.squareupsandbox.com"
      : "https://connect.squareup.com";

  return {
    accessToken,
    locationId,
    webhookSignatureKey,
    environment,
    baseUrl,
    isConfigured: Boolean(accessToken && locationId),
  };
}

export interface SquareCheckoutLineItem {
  name: string;
  quantity: number;
  unitPriceCad: number;
  note?: string;
}

export async function createSquarePaymentLink(params: {
  orderNumber: string;
  customerEmail: string;
  customerPhone: string;
  lineItems: SquareCheckoutLineItem[];
  deliveryFeeCad: number;
  gstAmountCad: number;
  redirectUrl: string;
}): Promise<{ ok: boolean; checkoutUrl?: string; paymentLinkId?: string; error?: string }> {
  const cfg = getSquareConfig();
  if (!cfg.isConfigured || !cfg.accessToken || !cfg.locationId) {
    return { ok: false, error: "SQUARE_NOT_CONFIGURED" };
  }

  const squareLineItems = params.lineItems.map((li) => ({
    name: li.name,
    quantity: String(li.quantity),
    note: li.note || undefined,
    base_price_money: {
      amount: Math.round(li.unitPriceCad * 100),
      currency: "CAD",
    },
  }));

  if (params.deliveryFeeCad > 0) {
    squareLineItems.push({
      name: "Calgary Saturday Zone Delivery",
      quantity: "1",
      note: "Flat zone-batched delivery",
      base_price_money: {
        amount: Math.round(params.deliveryFeeCad * 100),
        currency: "CAD",
      },
    });
  }

  if (params.gstAmountCad > 0) {
    squareLineItems.push({
      name: "Alberta GST (5%)",
      quantity: "1",
      note: "5% AB GST",
      base_price_money: {
        amount: Math.round(params.gstAmountCad * 100),
        currency: "CAD",
      },
    });
  }

  const idempotencyKey = crypto.randomUUID();
  const res = await fetch(`${cfg.baseUrl}/v2/online-checkout/payment-links`, {
    method: "POST",
    headers: {
      "Square-Version": "2025-01-23",
      Authorization: `Bearer ${cfg.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      idempotency_key: idempotencyKey,
      description: `Nasim's Saturday Drop — ${params.orderNumber}`,
      order: {
        location_id: cfg.locationId,
        reference_id: params.orderNumber,
        line_items: squareLineItems,
      },
      checkout_options: {
        redirect_url: params.redirectUrl,
        ask_for_shipping_address: false,
        accepted_payment_methods: {
          apple_pay: true,
          google_pay: true,
          cash_app_pay: false,
          afterpay_clearpay: false,
        },
      },
      pre_populated_data: {
        buyer_email: params.customerEmail,
        buyer_phone_number: params.customerPhone,
      },
    }),
  });

  const json = await res.json();
  if (!res.ok || !json?.payment_link?.url) {
    const errMsg =
      json?.errors?.[0]?.detail || "Square Canada checkout link creation failed.";
    return { ok: false, error: errMsg };
  }

  return {
    ok: true,
    checkoutUrl: json.payment_link.url,
    paymentLinkId: json.payment_link.id,
  };
}

/**
 * Verifies Square Webhook HMAC-SHA256 signature (`x-square-hmacsha256-signature`).
 */
export function verifySquareWebhookSignature(params: {
  notificationUrl: string;
  rawBody: string;
  signatureHeader: string | null;
}): boolean {
  const cfg = getSquareConfig();
  if (!cfg.webhookSignatureKey || !params.signatureHeader) {
    return false;
  }
  const hmac = crypto.createHmac("sha256", cfg.webhookSignatureKey);
  hmac.update(params.notificationUrl + params.rawBody);
  const expected = hmac.digest("base64");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(params.signatureHeader, "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
