# Nasim’s Release History & Rollback Guide

Every production deployment to **https://nasims.ca** is tracked with an annotated Git tag (`vX.Y.Z`) so you can roll back cleanly at any time.

## Quick Rollback Commands

- **Instant Vercel Rollback (10 seconds, zero rebuild):**
  In Vercel Dashboard → Project `nasims` → **Deployments** → select the previous `READY` deployment → **Instant Rollback**.
- **Git Code Rollback to any tagged release:**
  ```powershell
  git tag -l -n1
  git checkout -b rollback-to-v1.0.0 v1.0.0
  npx vercel deploy --prod --yes
  ```

---

## Releases

### `v2.4.1` — 2026-12-23 (Dynamic Per-Protein Macro & Calorie Switching)
- **Live Protein Choice Macro Adjustment (`src/lib/nutrition.ts` + `LandingClient.tsx` + `CheckoutDrawer.tsx` + `store.ts`):** Selecting **`Beef & Chicken` / `Half & Half`**, **`Charred Beef` / `Grilled Sirloin`**, or **`Saffron Chicken`** on `NSM-01`, `NSM-02`, `NSM-03`, and `NSM-06` now dynamically updates the photo **Protein** badge, inline **Protein • Carbs • Fat • kcal** row (exact Atwater `4P + 4C + 9F`, 0 kcal variance), cart total protein, and server-side order protein totals!

### `v2.4.0` — 2026-12-23 (1-Click VIP Email Blasts, Signed 1-Hour Early-Access Links & VIP CSV Export)
- **Cryptographically Signed VIP 1-Hour Early-Access Links (`src/lib/vipAccess.ts`):** Generates per-drop HMAC-SHA256 private links (`https://nasims.ca/?vip=...`) that unlock ordering on both storefront and server-side checkout (`reserveAndCreateOrder`) exactly 1 hour before the public release (e.g., Wed 11:00 AM MST) while keeping public checkout locked until noon.
- **1-Click VIP Email Blast Panel (`/admin` → Customers & VIPs):** Powered by Resend Batch API (`/emails/batch` from `orders@nasims.ca`) with 3 modes (`Tue 6 PM Menu Preview`, `Wed 11 AM VIP Early Access`, `Custom Note`), a `Send Test to My Inbox First` preview button, copyable private VIP link, automatic recipient deduplication, `last_notified_at` tracking, and 1-click **Export VIP CSV**.

### `v2.3.0` — 2026-12-23 (Pre-Launch Security, Checkout, Square Webhook & SEO Hardening Audit)
- **Fixed Checkout Duplicate Pickup Slot Bug:** Fixed `CheckoutDrawer.tsx` Lunch/Dinner wave filtering (prioritizing `slot.wave` over `window_start`), added auto-sync for `selectedSlotId`, and fixed `CREATE_SLOT` default `window_start`/`window_end` for `DINNER` slots (`16:30–18:30`).
- **Locked Down Endpoints & Webhooks:** Protected `POST /api/orders` behind admin auth (`401`), locked `/api/cron/drop-scheduler` against unauthenticated public hits (`401`), hardened Square webhook HMAC verification against buffer-length crashes and unsigned requests (`503`/`401`), wired automatic `sendOrderConfirmationEmails()` on Square `payment.completed`, marked uncharged preview checkouts `PENDING` instead of `PAID`, and added post-Square `?order=...&paid=1` confirmation banner on `LandingClient.tsx`.
- **Privacy, Validation & UX Hardening:** Removed `vmnasims@gmail.com` placeholder from `/admin` login gate, enforced box/SKU stock caps inside cart `+` controls, pinned `/admin` date displays to Calgary time (`America/Edmonton`), added Square gateway live status pill in `/admin`, added HTML/XML escaping in emails and Twilio webhooks, and added inline error states to waitlist forms.
- **SEO, Branding & Security Headers:** Added `robots.ts`, `sitemap.ts`, branded `icon.tsx` + `apple-icon.tsx` (eliminating `/favicon.ico` 404s), branded `not-found.tsx` 404 page, and HTTP security headers in `next.config.ts`.

### `v2.2.3` — 2026-12-23 (Option A: 100% Fully Cooked Served Hot vs. Served Chilled Standards)
- **Removed All Par-Baked / Oven-Finish Wording:** Updated `NSM-02` (10×18 Crispy Square Pan Pizza) description, FAQ, and quality pillar so customers clearly know every savory meal leaves the kitchen **100% fully cooked and served hot (≥ 60°C)** — with optional leftover/crisp-up tips tucked cleanly inside the collapsible reheating guide.
- **Unified Honest Serving Badges:** Standardized badges to **`Served Hot • Ready to Eat`** (`NSM-01`, `NSM-02`, `NSM-03`, `NSM-06`), **`Fresh Baked • Served Warm`** (`NSM-05`), and **`Served Chilled`** (`NSM-04`, `NSM-07`) with distinct visual cues on `LandingClient.tsx`.

### `v2.2.2` — 2026-12-23 (Aligned Inline Macro Row + Kept Bold Photo Protein Badge)
- Reverted the card body macro row in `LandingClient.tsx` to clean inline alignment (`Protein • Carbs • Fat • kcal`) while keeping the larger, bolder top-left golden Protein badge on every dish photo untouched.

### `v2.2.1` — 2026-12-23 (Cleaner Main Dish Descriptions & High-Impact Protein Macro Callouts)
- **Removed Gram Callouts from Main Dish Descriptions:** Dropped `"360g cooked"`, `"250g"`, and `"280g"` from customer-facing descriptions on `NSM-01`, `NSM-02`, and `NSM-03` (keeping internal kitchen prep sheet weights intact) so verified protein macros take center stage.
- **Bigger, Bolder First-Sight Protein Callouts:** Upgraded the top-left card protein badge (`text-base sm:text-lg font-black`) and added a bold burnt-terracotta hero protein pill (`text-xl sm:text-2xl font-black`) inside every card's macro bar in `LandingClient.tsx`.

### `v2.2.0` — 2026-12-23 (Inline Pickup Location Editor, Precision USDA Macro Calculator, Tiramisu & Protein+Mushroom Cup Updates)
- **Tiramisu (`NSM-04`):** Removed `"Greek-yogurt"` from tagline and description (`Lighter Whipped Mascarpone Cream`).
- **Extra Grilled Protein & Mushroom Cup (`NSM-06`):** Added seared garlic cremini mushrooms alongside flame-grilled AAA sirloin / saffron chicken (`63g P / 5g C / 13g F = 389 kcal` exact Atwater math) and removed clunky `"Cooked Weight"` customer-facing tagline.
- **Editable Pickup Location Everywhere:** Added inline Quick Pickup Location editors on `/admin` Overview and Calendar tabs, and replaced all hardcoded `16 Ave & Centre St N` strings in `LandingClient.tsx`, `CheckoutDrawer.tsx`, and Google Maps route origin with live `drop.pickup_location_label` (plus dynamic `$85+` free delivery threshold and delivery stop cap).
- **Precision Macro & Calorie Auto-Calculation Engine (`src/lib/nutrition.ts`):** Added real-time `Auto` Atwater calorie sync (`4P + 4C + 9F`, 0 kcal variance), live per-person & `% P/% C/% F` + `g protein/$1` telemetry, server-side calorie auto-sync, and a built-in **USDA Recipe Ingredient Calculator** (supporting both Cooked g and Raw g with real cooking-yield shrinkage conversion!) inside the `/admin` Menu Dish Editor.

### `v2.1.2` — 2026-12-23 (Fantasy Bread Rename & 4-Person 10×18 Square Pan Pizza Anchor at $10.50/person)
- **Renamed Flatbread → Fantasy Bread:** Updated `NSM-05` (`Mama’s Hearth Fantasy Bread Twin-Pack`), `NSM-07` sauce duo description, category filter tab (`Fantasy Bread, Protein & Dip`), catering copy, kitchen portrait alt text, and admin image preset labels across `src/` and live DB.
- **Updated `NSM-02` 10×18 Crispy Square Pan Pizza to `Feeds 4`:** Adjusted `servings_per_box` from `2 → 4` (`$42 / 4 = $10.50 / person`), dynamically updating the storefront's advertised starting per-person anchor (`from $10.50 / person`) across Hero, Trust Strip, Menu Header, FAQ, and SEO `<meta>`/`og:`/`twitter:` tags.

### `v2.1.1` — 2026-12-23 (Margin-Protected Calgary Pricing Update & Dynamic Per-Person Anchors)
- **Updated All 7 Launch Menu Prices & Free-Delivery Threshold:** `NSM-01` Kabab Bowl `$31 → $34` (`$17/person`), `NSM-02` Square Pan Pizza `$39 → $42` (`$21/person`), `NSM-03` Baked Rigatoni `$34 → $36` (`$18/person`), `NSM-04` Espresso Tiramisu `$14 → $15`, `NSM-05` Flatbread Twin-Pack `$8 → $9`, `NSM-06` Extra 200g Protein Cup `$15 → $16`, `NSM-07` House Sauce Duo `$2 → $3`, and Free Delivery Threshold `$75 → $85`.
- **Dynamic Storefront Price Anchor:** Hero, Trust Strip, Menu subheading, and FAQ in `LandingClient.tsx` now dynamically compute the lowest Main Box per-person price directly from live menu data (no hardcoded `$15.50` anywhere), and updated SEO `<meta>`/`og:`/`twitter:` tags in `layout.tsx` to `$17.00/person`.

### `v2.1.0` — 2026-12-23 (Vercel Blob Instant-Consistency Persistence Fix & Editable Weekly Box Cap)
- **Fixed Pickup Slot Deletion / Admin Persistence Bug (`persistence.ts`):** Added `useCache: false` to private Vercel Blob reads (`get(BLOB_PATH, { access: "private", useCache: false })`), `cacheControlMaxAge: 60` on writes, and `Cache-Control: no-store` headers on `/api/admin` and `/api/drop` so deleted pickup slots and edits never revert to stale CDN-cached state. Also fixed `loadSnapshot` dependency re-fetching in `AdminDashboard.tsx` and strict active-drop slot scoping in `page.tsx` and `/api/drop`.
- **Editable Total Weekly Box Cap (`weekly_box_cap`):** Removed all hardcoded `60` box labels across `LandingClient.tsx` (Hero, How It Works, VIP Waitlist, FAQ), added unified two-layer inventory math (`computeBatchInventory`) enforcing BOTH per-SKU caps and the Master Weekly Box Cap at checkout, and added quick Master Box Cap editors (with optional proportional Main SKU auto-split) across `/admin` Overview, Calendar Edit Modal, and Menu & Inventory Manager.
- **Enhanced Admin Controls:** Added `-1` / `+1` capacity tweaks and `Hide / Show` visibility toggles on pickup slots, plus `Serving Style`, `Halal Available`, `Allergens`, and 1-click Atwater `Auto` calorie calculation (`4P + 4C + 9F`) in the Menu Dish editor.

### `v2.0.1` — 2026-12-23 (Updated "The Kitchen" Family Story Copy)
- Updated **"The Kitchen"** section badge, heading (`One Family. One Permitted Kitchen. Zero Shortcuts.`), and family story paragraph in `LandingClient.tsx` to highlight our warm blistered fantasy breads, lighter espresso tiramisu, live-fire grill, huge 18" Detroit-style pizzas, and baked rigatoni pans.

### `v2.0.0` — 2026-12-22 (Full Culinary, Legal, Conversion & Authentic Photography Overhaul)
- **Compliance (AHS AR 31/2006 & Calgary Bylaw 1P2007):** Removed residential driveway (`VIP_NW_PICKUP`) handoff completely. Fulfillment is strictly **Permitted Calgary Commercial Kitchen Pickup** + **Calgary T2/T3 Zone Delivery**.
- **Focused 7-SKU Launch Menu & Exact Macro Math (`4P + 4C + 9F = kcal`):** 3 Hot Mains (**Charred Beef & Saffron Chicken Bowl** $31, **Crispy Square Pan Pizza (10×18)** $39 with Half & Half / Grilled Sirloin / Saffron Chicken, **Baked Rigatoni Protein Tray** $34), **Lighter Espresso Tiramisu Tray** $14 (Greek yogurt — no Skyr contradiction), **Mama’s Hearth Flatbread Twin-Pack** $8 (honest 16g olive-oil fat), **Extra 200g Grilled Protein Cup** $15 (cooked weight), and **$2 House Sauce & Spice Duo**. Paused Steak Frites & Philly Melt for future rotating drops.
- **Schedule, Metadata & Honest Scarcity:** Unified all SEO `<meta>`/`og:`/`twitter:` tags to the 48-hour window (**Wed 12 PM – Fri 12 PM MST**; VIP **Wed 11 AM**; Menu Preview **Tue 6 PM MST**). Auto-resolves upcoming Saturday service date (zero stale dates!). Hid stock badges when closed, removed hardcoded waitlist count, removed "Zero Seed Oils" claim and "55/45" jargon.
- **Conversion & Human Story:** Added **"The Kitchen"** family story block with professionally retouched Mom & Dad kitchen portrait (`the-kitchen-family.jpg`), replaced all food photos with natural window-light takeout-box photography, added **per-person price anchors**, **Halal Available** badges, **Eat Hot Now / 8-Min Oven Finish** badges, collapsible **Allergens**, **Dual Saturday Pickup Waves (`12:30–2:30 PM` & `4:30–6:30 PM`)**, and **Catering (15+) CTA (`587-401-0456` / `hello@nasims.ca`)**.

### `v1.4.1` — 2026-12-15 (Branded Public Email `hello@nasims.ca`)
- Updated all public-facing storefront, Coming Soon cover, and customer email reply-to addresses to **`hello@nasims.ca`** (forwarding automatically to `vmnasims@gmail.com` via Cloudflare Email Routing), keeping `vmnasims@gmail.com` private for `/admin` login and owner alerts.

### `v1.4.0` — 2026-12-15 (Animated Wordmark on Coming Soon Cover + 48-Hr Pre-Order Window & 1-Hr Early VIP Access)
- **Animated Nasim's Wordmark:** Added cinematic entrance reveal, warm hearth-ember ambient glow, and subtle gold light sweep to Nasim's wordmark on `ComingSoonCover.tsx` (respects `prefers-reduced-motion`).
- **48-Hour Pre-Order Window + 1-Hour Early VIP Access:** Expanded regular pre-orders to **48 hours** (**Wednesday 12:00 PM – Friday 12:00 PM MST**), with VIP Early-Access opening **1 full hour earlier (Wednesday 11:00 AM MST)** across storefront, `.ics` calendar alarm, emails, and cron scheduler.

### `v1.3.0` — 2026-12-15 ("Coming Soon" Cover Page Toggle + Admin Preview Bypass)
- **Coming Soon Cover (`ComingSoonCover.tsx`):** Branded Calgary launch cover with Nasim's wordmark, working VIP Waitlist signup, and `vmnasims@gmail.com` contact link.
- **1-Click Toggle in `/admin → Overview`:** Flip between public storefront and Coming Soon cover instantly (persisted in Private Vercel Blob).
- **Authenticated Admin Preview (`/?preview=1`):** Signed-in operators can preview the real landing page live while public visitors continue seeing the Coming Soon cover.

### `v1.2.0` — 2026-12-13 (Automatic Thu 12 PM – Fri 12 PM MST Ordering Window Lock)
- **AK Pizza-Style Time-Gated Pre-Ordering:** Added `src/lib/dropWindow.ts` enforced on BOTH storefront UI and server-side checkout API. Outside the 24-hour window (`drop_opens_at` → `drop_closes_at`), ordering is automatically locked (`UPCOMING` / `CLOSED`) while customers can preview the full menu, join the VIP Early-Access list, and add the Thursday 12:00 PM drop to their calendar.
- **Zero-Refresh Auto-Unlock:** The exact second the Thursday 12:00 PM MST countdown hits zero, `Add to Box` unlocks automatically in the browser.

### `v1.1.0` — 2026-12-13 (Qualitative Scarcity, Resend Email Engine, .ics Calendar, Box Cap & Demo Reset)
- **Qualitative Scarcity Labels:** Replaced exact remaining SKU counts on `nasims.ca` with `Available`, `Running Low`, `Almost Gone`, and `Sold Out` (exact numbers remain visible privately inside `/admin`).
- **AK Pizza / Hotplate Refinements:** Configurable **Max Main Boxes / Order** cap (default `4`), 1-tap **Add Thu Drop to Calendar (`.ics`)** reminder button, and clear >24h cancellation / >15-min late-pickup policy in FAQ & Checkout.
- **Smart Auto-Countdown:** Counts down to `drop_closes_at` when `LIVE` (Fri 12:00 PM MST) or `drop_opens_at` when `WAITLIST` (Thu 12:00 PM MST), and auto-rolls to the next Thu/Fri 12:00 PM MST if a saved timestamp is in the past.
- **Automated Emails (Resend):** Customer VIP Waitlist Welcome email, Order Confirmation + Receipt + Reheating Guide email, and instant owner alerts to `vmnasims@gmail.com` (activates automatically when `RESEND_API_KEY` is added to Vercel).
- **1-Click Demo Reset:** Added **"Wipe Demo Data & Start Fresh (0 Orders)"** in `/admin → Customers & Backup` to clear sample orders/waitlist/sold counts while keeping menu & calendar intact.

### `v1.0.0` — 2026-12-13 (Initial Production Launch + Multi-Week Calendar & Cloud DB)
- **Storefront (`https://nasims.ca`):** `Plus Jakarta Sans` + `Inter` typography, 24-hour weekly drop window (Thu 12:00 PM – Fri 12:00 PM MST), Saturday afternoon pickup starting `12:30 PM`, 1-tap menu cards with inline `Beef / Chicken / Beef & Chicken` selector, clearly defined NW Calgary VIP Express Pickup (5-car cap), 15-minute early-access VIP waitlist (Thu 11:45 AM), Square Canada checkout adapter + 5% AB GST.
- **Security:** `/admin` hidden from public storefront and locked behind `HttpOnly` HMAC-SHA256 signed session cookie (`vmnasims@gmail.com`).
- **Persistence & `/admin`:** Private Vercel Blob (`nasims-data`, S3-backed) multi-week drop store, immutable weekly archives (`nasims/archives/<drop_id>.json`), 6-tab bird's-eye dashboard (`Overview`, `Calendar & Drops`, `Orders`, `Menu`, `Kitchen & Routes`, `Customers & Backup`), CSV export, and JSON backup/restore.
