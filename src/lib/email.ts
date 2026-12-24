import { DropConfig, MenuItem, Order, WaitlistSubscriber } from "./types";

const OWNER_EMAIL = process.env.CONTACT_EMAIL || "vmnasims@gmail.com";
const PUBLIC_CONTACT_EMAIL = "hello@nasims.ca";
const FROM_EMAIL =
  process.env.AUTOMATION_FROM_EMAIL || "Nasim's Calgary <orders@nasims.ca>";

function escapeHtml(raw: string | undefined | null): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [params.to],
        reply_to: params.replyTo || PUBLIC_CONTACT_EMAIL,
        subject: params.subject,
        html: params.html,
      }),
    });
    if (!res.ok) {
      return { sent: false, reason: `HTTP ${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "Network error" };
  }
}

export async function sendWaitlistEmails(sub: WaitlistSubscriber): Promise<boolean> {
  if (!isEmailConfigured()) return false;

  const customerHtml = `
    <div style="font-family: Inter, system-ui, sans-serif; max-width: 560px; margin: 0 auto; background: #F6F1E9; color: #1F1D1B; padding: 28px; border-radius: 16px;">
      <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C85A32; margin: 0;">Nasim's Calgary • VIP Early Access</p>
      <h1 style="font-size: 24px; margin: 8px 0 12px;">You're locked in as VIP #${sub.vip_number}!</h1>
      <p style="font-size: 14px; line-height: 1.6; color: #3D3935;">
        Hi ${escapeHtml(sub.first_name) || "there"},<br/><br/>
        You're officially on Nasim's Weekly VIP Early-Access List (${escapeHtml(sub.preferred_zone)} Calgary).
        Every <strong>Tuesday at 6:00 PM MST</strong> you'll get a first look at Saturday's menu, and every <strong>Wednesday at 11:00 AM MST</strong> — 1 full hour before our 48-hour public pre-order opens at noon — you'll receive our private drop link so you can claim your Saturday boxes before they sell out.
      </p>
      <p style="margin-top: 20px;">
        <a href="https://nasims.ca" style="display: inline-block; background: #C85A32; color: #FFFFFF; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 10px; font-size: 14px;">View This Week's Menu</a>
      </p>
      <p style="font-size: 12px; color: #6A645E; margin-top: 24px;">Questions or catering for 15+? Reply directly to ${PUBLIC_CONTACT_EMAIL} or call/text 587-401-0456.</p>
    </div>
  `;

  const ownerHtml = `
    <div style="font-family: Inter, system-ui, sans-serif; padding: 16px;">
      <h2>New VIP Waitlist Signup (#${sub.vip_number})</h2>
      <p><strong>Name:</strong> ${escapeHtml(sub.first_name) || "N/A"}</p>
      <p><strong>Phone:</strong> ${escapeHtml(sub.phone_e164)}</p>
      <p><strong>Email:</strong> ${escapeHtml(sub.email) || "N/A"}</p>
      <p><strong>Calgary Zone:</strong> ${escapeHtml(sub.preferred_zone)}</p>
    </div>
  `;

  const [cRes] = await Promise.all([
    sub.email
      ? sendResendEmail({
          to: sub.email,
          subject: `You're VIP #${sub.vip_number} — Nasim's 1-Hour Early VIP Access`,
          html: customerHtml,
        })
      : Promise.resolve({ sent: false }),
    sendResendEmail({
      to: OWNER_EMAIL,
      subject: `[Nasim's] New VIP Waitlist Signup (#${sub.vip_number})`,
      html: ownerHtml,
    }),
  ]);

  return cRes.sent;
}

export async function sendOrderConfirmationEmails(params: {
  order: Order;
  serviceDateLabel: string;
  pickupLocationLabel: string;
  reheatingGuides: { sku: string; name: string; instructions: string }[];
}): Promise<boolean> {
  if (!isEmailConfigured()) return false;
  const { order, serviceDateLabel, pickupLocationLabel, reheatingGuides } = params;

  const itemsRows = order.items
    .map(
      (i) =>
        `<tr>
          <td style="padding: 8px 0; border-bottom: 1px solid #E8DFD1;"><strong>${i.quantity}× ${escapeHtml(i.name)}</strong>${
            i.protein_choice ? ` <span style="color:#6A645E;">(${escapeHtml(i.protein_choice)})</span>` : ""
          }</td>
          <td style="padding: 8px 0; border-bottom: 1px solid #E8DFD1; text-align: right;">$${(
            i.unit_price * i.quantity
          ).toFixed(2)}</td>
        </tr>`
    )
    .join("");

  const handoffSummary =
    order.fulfillment_type === "ZONE_DELIVERY"
      ? `<strong>Calgary Zone Delivery (${escapeHtml(order.delivery_zone)}):</strong> ${escapeHtml(order.delivery_address)} (${escapeHtml(order.postal_code)})`
      : `<strong>Saturday Kitchen Pickup:</strong> ${escapeHtml(order.pickup_slot_label)} at ${escapeHtml(pickupLocationLabel)}`;

  const reheatHtml = reheatingGuides
    .map((g) => `<p style="margin: 6px 0; font-size: 13px;"><strong>${escapeHtml(g.name)}:</strong> ${escapeHtml(g.instructions)}</p>`)
    .join("");

  const paymentBadge =
    order.payment_status === "PAID"
      ? `Order Confirmed • ${escapeHtml(order.order_number)} (${escapeHtml(order.bag_number)})`
      : `Order Reserved (Payment Pending) • ${escapeHtml(order.order_number)} (${escapeHtml(order.bag_number)})`;

  const customerHtml = `
    <div style="font-family: Inter, system-ui, sans-serif; max-width: 600px; margin: 0 auto; background: #F6F1E9; color: #1F1D1B; padding: 28px; border-radius: 16px;">
      <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C85A32; margin: 0;">${paymentBadge}</p>
      <h1 style="font-size: 24px; margin: 8px 0 12px;">See you ${escapeHtml(serviceDateLabel)}, ${escapeHtml(order.customer_name)}!</h1>
      <p style="font-size: 14px; color: #3D3935;">${handoffSummary}</p>

      <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
        ${itemsRows}
        <tr><td style="padding-top: 10px;">Subtotal</td><td style="padding-top: 10px; text-align: right;">$${order.subtotal.toFixed(2)}</td></tr>
        <tr><td>Delivery</td><td style="text-align: right;">${order.delivery_fee === 0 ? "FREE" : `$${order.delivery_fee.toFixed(2)}`}</td></tr>
        <tr><td>Alberta GST (5%)</td><td style="text-align: right;">$${order.gst_amount.toFixed(2)}</td></tr>
        <tr><td style="padding-top: 8px; font-weight: 800; font-size: 16px;">Total (CAD)</td><td style="padding-top: 8px; font-weight: 800; font-size: 16px; text-align: right;">$${order.total_paid.toFixed(2)}</td></tr>
      </table>

      <div style="margin-top: 20px; padding: 14px; background: #FCF9F4; border-radius: 12px; border: 1px solid #E8DFD1;">
        <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; color: #7A5413; margin: 0 0 6px;">Quick Heating Guide</p>
        ${reheatHtml}
      </div>

      <p style="font-size: 12px; color: #6A645E; margin-top: 20px;">
        Cancellation Policy: Refundable &gt;24 hours before Saturday pickup (minus card processing fee); non-refundable within 24 hours. Running &gt;15 min late? Reply to ${PUBLIC_CONTACT_EMAIL} or call/text 587-401-0456!
      </p>
    </div>
  `;

  const ownerHtml = `
    <div style="font-family: Inter, system-ui, sans-serif; padding: 16px;">
      <h2>New Order ${escapeHtml(order.order_number)} (${escapeHtml(order.payment_status)}) — $${order.total_paid.toFixed(2)} CAD</h2>
      <p><strong>Customer:</strong> ${escapeHtml(order.customer_name)} • ${escapeHtml(order.customer_phone)} • ${escapeHtml(order.customer_email)}</p>
      <p>${handoffSummary}</p>
      <ul>${order.items
        .map(
          (i) =>
            `<li>${i.quantity}× ${escapeHtml(i.name)}${i.protein_choice ? ` (${escapeHtml(i.protein_choice)})` : ""} — $${(
              i.unit_price * i.quantity
            ).toFixed(2)}</li>`
        )
        .join("")}</ul>
      <p><strong>Notes:</strong> ${escapeHtml(order.customer_notes) || "None"}</p>
      <p><a href="https://nasims.ca/admin">Open Operator Dashboard</a></p>
    </div>
  `;

  const [cRes] = await Promise.all([
    order.customer_email
      ? sendResendEmail({
          to: order.customer_email,
          subject: `Nasim's Order Confirmed: ${order.order_number} (${serviceDateLabel})`,
          html: customerHtml,
        })
      : Promise.resolve({ sent: false }),
    sendResendEmail({
      to: OWNER_EMAIL,
      subject: `[Nasim's] New Order ${order.order_number} — $${order.total_paid.toFixed(2)} CAD`,
      html: ownerHtml,
    }),
  ]);

  return cRes.sent;
}

export type VipBlastMode = "MENU_PREVIEW" | "VIP_EARLY_ACCESS" | "CUSTOM";

function buildVipBlastHtml(params: {
  mode: VipBlastMode;
  drop: DropConfig;
  menu: MenuItem[];
  vipUrl: string;
  firstName?: string;
  customMessage?: string;
}): { subject: string; html: string } {
  const { mode, drop, menu, vipUrl, firstName, customMessage } = params;
  const activeMenu = menu
    .filter((m) => m.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi VIP,";
  const boxCap = Math.max(1, drop.weekly_box_cap || 60);

  const menuRows = activeMenu
    .map((m) => {
      const perPerson = (m.base_price / Math.max(1, m.servings_per_box)).toFixed(2);
      const unitLabel = m.sku === "NSM-07" ? "cup" : "person";
      return `
        <tr>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD1;">
            <strong style="color: #1F1D1B; font-size: 14px;">${escapeHtml(m.name)}</strong>
            ${
              m.halal_available
                ? `<span style="display:inline-block; margin-left:6px; background:#047857; color:#FFFFFF; font-size:10px; font-weight:700; padding:2px 6px; border-radius:999px;">Halal Available</span>`
                : ""
            }
            <div style="font-size: 12px; color: #524C46; margin-top: 2px;">
              <strong style="color:#C85A32;">${m.protein_grams}g Protein</strong> • ${m.calories.toLocaleString()} kcal • Feeds ${m.servings_per_box} • ${escapeHtml(m.serving_style || "Served Hot • Ready to Eat")}
            </div>
          </td>
          <td style="padding: 10px 0; border-bottom: 1px solid #E8DFD1; text-align: right; white-space: nowrap; vertical-align: top;">
            <strong style="font-size: 15px; color: #1F1D1B;">$${m.base_price}</strong>
            <div style="font-size: 11px; color: #2B3529; font-weight: 700;">$${perPerson} / ${unitLabel}</div>
          </td>
        </tr>
      `;
    })
    .join("");

  if (mode === "MENU_PREVIEW") {
    const subject = `Tuesday Menu Preview: ${drop.service_date_label} Batch (VIPs Order Tomorrow at 11 AM!)`;
    const html = `
      <div style="font-family: Inter, system-ui, sans-serif; max-width: 600px; margin: 0 auto; background: #F6F1E9; color: #1F1D1B; padding: 28px; border-radius: 16px;">
        <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C85A32; margin: 0;">Nasim's Calgary • Tuesday VIP Menu Preview</p>
        <h1 style="font-size: 24px; margin: 8px 0 12px;">${escapeHtml(drop.service_date_label)} Menu Is Live to Preview</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #3D3935;">
          ${greeting}<br/><br/>
          Here is your first look at this Saturday's fresh small-batch lineup (strictly capped at <strong>${boxCap} boxes</strong>).
          Your private <strong>VIP 1-Hour Early Access</strong> link goes live tomorrow — <strong>Wednesday at 11:00 AM MST</strong> — one full hour before public pre-ordering opens at noon.
        </p>
        ${
          customMessage
            ? `<p style="font-size: 14px; line-height: 1.6; color: #1F1D1B; background: #FCF9F4; padding: 12px 14px; border-left: 3px solid #C9963B; border-radius: 8px;">${escapeHtml(customMessage).replace(/\n/g, "<br/>")}</p>`
            : ""
        }
        <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
          ${menuRows}
        </table>
        <div style="margin-top: 20px; padding: 14px; background: #2B3529; color: #F6F1E9; border-radius: 12px; font-size: 13px;">
          <strong style="color: #E2B660;">Saturday Handoff:</strong> Free pickup at ${escapeHtml(drop.pickup_location_label)} (Lunch 12:30–2:30 PM or Dinner 4:30–6:30 PM) — or Calgary T2/T3 delivery ($${drop.flat_delivery_fee} flat, FREE on $${drop.free_delivery_threshold}+).
        </div>
        <p style="margin-top: 20px;">
          <a href="https://nasims.ca/#menu" style="display: inline-block; background: #C85A32; color: #FFFFFF; text-decoration: none; font-weight: 700; padding: 13px 22px; border-radius: 10px; font-size: 14px;">Preview Full Menu &amp; Macros</a>
        </p>
        <p style="font-size: 12px; color: #6A645E; margin-top: 22px;">
          Questions or catering for 15+? Reply to ${PUBLIC_CONTACT_EMAIL} or call/text 587-401-0456.
        </p>
      </div>
    `;
    return { subject, html };
  }

  if (mode === "VIP_EARLY_ACCESS") {
    const subject = `VIP EARLY ACCESS OPEN NOW: Claim Your ${drop.service_date_label} Box (1 Hr Before Public!)`;
    const html = `
      <div style="font-family: Inter, system-ui, sans-serif; max-width: 600px; margin: 0 auto; background: #F6F1E9; color: #1F1D1B; padding: 28px; border-radius: 16px;">
        <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C85A32; margin: 0;">Nasim's Calgary • Private VIP Early-Access Link</p>
        <h1 style="font-size: 24px; margin: 8px 0 12px;">Your 1-Hour VIP Ordering Window Is Open!</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #3D3935;">
          ${greeting}<br/><br/>
          You have first pick of this <strong>${escapeHtml(drop.service_date_label)}</strong> batch (strictly <strong>${boxCap} boxes</strong>) and first pick of Lunch (12:30–2:30 PM) &amp; Dinner (4:30–6:30 PM) pickup waves — <strong>1 full hour before public ordering opens at noon</strong>.
        </p>
        ${
          customMessage
            ? `<p style="font-size: 14px; line-height: 1.6; color: #1F1D1B; background: #FCF9F4; padding: 12px 14px; border-left: 3px solid #C9963B; border-radius: 8px;">${escapeHtml(customMessage).replace(/\n/g, "<br/>")}</p>`
            : ""
        }
        <p style="margin: 22px 0;">
          <a href="${escapeHtml(vipUrl)}" style="display: inline-block; background: #C85A32; color: #FFFFFF; text-decoration: none; font-weight: 800; padding: 14px 24px; border-radius: 12px; font-size: 15px;">Unlock VIP Ordering Now →</a>
        </p>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
          ${menuRows}
        </table>
        <p style="font-size: 12px; color: #6A645E; margin-top: 22px;">
          Use your private link above before public release at 12:00 PM MST. Questions or catering (15+)? Reply to ${PUBLIC_CONTACT_EMAIL} or call/text 587-401-0456.
        </p>
      </div>
    `;
    return { subject, html };
  }

  const subject = `Update from Nasim's Calgary (${drop.service_date_label})`;
  const html = `
    <div style="font-family: Inter, system-ui, sans-serif; max-width: 600px; margin: 0 auto; background: #F6F1E9; color: #1F1D1B; padding: 28px; border-radius: 16px;">
      <p style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #C85A32; margin: 0;">Nasim's Calgary • VIP Kitchen Update</p>
      <h1 style="font-size: 24px; margin: 8px 0 12px;">A Quick Note From Our Family Kitchen</h1>
      <p style="font-size: 14px; line-height: 1.65; color: #3D3935;">
        ${greeting}<br/><br/>
        ${escapeHtml(customMessage || "Our next high-protein Saturday batch is coming up soon — visit nasims.ca to preview the menu!").replace(/\n/g, "<br/>")}
      </p>
      <p style="margin-top: 22px;">
        <a href="https://nasims.ca" style="display: inline-block; background: #C85A32; color: #FFFFFF; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 10px; font-size: 14px;">Visit nasims.ca</a>
      </p>
      <p style="font-size: 12px; color: #6A645E; margin-top: 22px;">
        Questions or catering (15+)? Reply to ${PUBLIC_CONTACT_EMAIL} or call/text 587-401-0456.
      </p>
    </div>
  `;
  return { subject, html };
}

/**
 * Sends a VIP email blast using Resend's Batch API (up to 50 emails per HTTP call)
 * with automatic deduplication and optional test-only mode to the owner inbox.
 */
export async function sendVipEmailBlast(params: {
  mode: VipBlastMode;
  drop: DropConfig;
  menu: MenuItem[];
  recipients: WaitlistSubscriber[];
  vipUrl: string;
  customSubject?: string;
  customMessage?: string;
  testOnly?: boolean;
}): Promise<{
  ok: boolean;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  error?: string;
}> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      error: "RESEND_API_KEY is not configured in Vercel.",
    };
  }

  if (params.testOnly) {
    const built = buildVipBlastHtml({
      mode: params.mode,
      drop: params.drop,
      menu: params.menu,
      vipUrl: params.vipUrl,
      firstName: "Aidin (Test Preview)",
      customMessage: params.customMessage,
    });
    const subject = `[TEST PREVIEW] ${params.customSubject?.trim() || built.subject}`;
    const res = await sendResendEmail({
      to: OWNER_EMAIL,
      subject,
      html: built.html,
    });
    return {
      ok: res.sent,
      sentCount: res.sent ? 1 : 0,
      failedCount: res.sent ? 0 : 1,
      skippedCount: 0,
      error: res.sent ? undefined : res.reason,
    };
  }

  // Deduplicate active subscribers with valid email addresses
  const seen = new Set<string>();
  const validSubs: WaitlistSubscriber[] = [];
  let skippedCount = 0;

  for (const sub of params.recipients) {
    const email = (sub.email || "").trim().toLowerCase();
    if (sub.status !== "ACTIVE" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      skippedCount++;
      continue;
    }
    if (seen.has(email)) {
      skippedCount++;
      continue;
    }
    seen.add(email);
    validSubs.push(sub);
  }

  if (!validSubs.length) {
    return {
      ok: false,
      sentCount: 0,
      failedCount: 0,
      skippedCount,
      error: "No active VIP subscribers with valid email addresses found.",
    };
  }

  let sentCount = 0;
  let failedCount = 0;
  const CHUNK_SIZE = 50;

  for (let i = 0; i < validSubs.length; i += CHUNK_SIZE) {
    const chunk = validSubs.slice(i, i + CHUNK_SIZE);
    const batchPayloads = chunk.map((sub) => {
      const built = buildVipBlastHtml({
        mode: params.mode,
        drop: params.drop,
        menu: params.menu,
        vipUrl: params.vipUrl,
        firstName: sub.first_name,
        customMessage: params.customMessage,
      });
      return {
        from: FROM_EMAIL,
        to: [sub.email.trim()],
        reply_to: PUBLIC_CONTACT_EMAIL,
        subject: params.customSubject?.trim() || built.subject,
        html: built.html,
      };
    });

    try {
      const res = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batchPayloads),
      });
      if (res.ok) {
        sentCount += chunk.length;
      } else {
        failedCount += chunk.length;
      }
    } catch {
      failedCount += chunk.length;
    }
  }

  return {
    ok: sentCount > 0,
    sentCount,
    failedCount,
    skippedCount,
    error: sentCount === 0 ? "Resend batch API failed to deliver emails." : undefined,
  };
}
