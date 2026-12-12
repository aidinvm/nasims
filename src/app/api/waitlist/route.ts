import { NextRequest, NextResponse } from "next/server";
import { addWaitlistSubscriber, getStore } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim();
    const zone = String(body.preferred_zone || "NW").trim();

    if (!email && !phone) {
      return NextResponse.json(
        { error: "Enter a mobile number or email to join the Thursday Noon Drop List." },
        { status: 400 }
      );
    }

    const subscriber = addWaitlistSubscriber({
      phone_e164: phone || "+14030000000",
      email: email || "vip@nasims.ca",
      preferred_zone: zone,
    });

    const store = getStore();
    return NextResponse.json(
      {
        subscriber,
        totalWaitlist: store.waitlist.filter((w) => w.status === "ACTIVE").length,
        message: "You're on the Thursday 12:00 PM MST VIP Drop List.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not join waitlist." }, { status: 400 });
  }
}
