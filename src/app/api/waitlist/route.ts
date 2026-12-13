import { NextRequest, NextResponse } from "next/server";
import { addWaitlistSubscriber } from "@/lib/store";
import { sendWaitlistEmails } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const firstName = String(body.first_name || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim();
    const zone = String(body.preferred_zone || "NW").trim();

    if (!phone && !email) {
      return NextResponse.json(
        { error: "Please enter your mobile number or email for Thursday 11:45 AM VIP early access." },
        { status: 400 }
      );
    }

    const { subscriber, totalWaitlist } = await addWaitlistSubscriber({
      first_name: firstName || undefined,
      phone_e164: phone || "+14030000000",
      email: email || "vmnasims@gmail.com",
      preferred_zone: zone,
    });

    const emailSent = await sendWaitlistEmails(subscriber);

    return NextResponse.json(
      {
        subscriber,
        vipNumber: subscriber.vip_number,
        totalWaitlist,
        emailSent,
        message: `You're locked in as VIP #${subscriber.vip_number}. Watch for your 15-minute early-access link Thursday at 11:45 AM MST.`,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Could not join waitlist." }, { status: 400 });
  }
}
