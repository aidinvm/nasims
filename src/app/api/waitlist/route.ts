import { NextRequest, NextResponse } from "next/server";
import { addWaitlistSubscriber } from "@/lib/store";
import { sendWaitlistEmails } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const firstName = String(body.first_name || "").trim().slice(0, 60);
    const phone = String(body.phone || "").trim().slice(0, 25);
    const email = String(body.email || "").trim().slice(0, 120);
    const zone = ["NW", "NE", "SW", "SE", "CENTRAL"].includes(String(body.preferred_zone || "").trim().toUpperCase())
      ? String(body.preferred_zone).trim().toUpperCase()
      : "NW";

    if (!phone && !email) {
      return NextResponse.json(
        { error: "Please enter your mobile number or email for Wednesday 11:00 AM VIP early access." },
        { status: 400 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const { subscriber, totalWaitlist } = await addWaitlistSubscriber({
      first_name: firstName || undefined,
      phone_e164: phone || "+14030000000",
      email: email || "",
      preferred_zone: zone,
    });

    const emailSent = await sendWaitlistEmails(subscriber);

    return NextResponse.json(
      {
        subscriber,
        vipNumber: subscriber.vip_number,
        totalWaitlist,
        emailSent,
        message: `You're locked in as VIP #${subscriber.vip_number}. Watch for your 1-hour early-access link Wednesday at 11:00 AM MST.`,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not join waitlist." }, { status: 400 });
  }
}
