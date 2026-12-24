import { NextRequest, NextResponse } from "next/server";
import { markCurbsideArrivedByPhone } from "@/lib/store";

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";
    let from = "";
    let bodyText = "";

    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await req.formData();
      from = String(form.get("From") || "");
      bodyText = String(form.get("Body") || "");
    } else {
      const json = await req.json();
      from = String(json.From || json.phone || "");
      bodyText = String(json.Body || json.message || "");
    }

    if (bodyText.trim().toUpperCase().includes("HERE")) {
      const order = await markCurbsideArrivedByPhone(from);
      if (order) {
        return new NextResponse(
          `<?xml version="1.0" encoding="UTF-8"?><Response><Message>Got it ${escapeXml(order.customer_name)}! Bringing ${escapeXml(order.bag_number)} (${escapeXml(order.order_number)}) out hot right now.</Message></Response>`,
          { headers: { "Content-Type": "text/xml" } }
        );
      }
    }

    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><Response><Message>Thanks for texting Nasim's! Text HERE when you pull up for Saturday afternoon pickup.</Message></Response>`,
      { headers: { "Content-Type": "text/xml" } }
    );
  } catch {
    return NextResponse.json({ error: "Invalid Twilio webhook" }, { status: 400 });
  }
}
