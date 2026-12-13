# Nasim’s — Technical Architecture, Landing Page & Agentic `/admin` Blueprint
**Target Build Environment:** Antigravity (AI-Native / Agentic Full-Stack Generation)  
**Brand Identity:** `@nasims` (Deep Olive `#3D4A3A`, Warm Cream `#F5EFE6`, Saffron Gold `#C9963B`, Terracotta Ember `#C85A32`, Charred Iron `#242220`)  
**Market & Compliance:** Calgary, Alberta, Canada (AHS Food Safety `AR 31/2006` & City of Calgary Residential Bylaw `1P2007` compliant)  
**Operational Goal:** Zero-touch, fully automated weekly "Thursday Noon Drop → weekend (Saturday and Sunday) Handoff" engine requiring minimal operator intervention.

---

## 1. System Philosophy: The "Zero-Touch" Agentic Loop

The platform is not a static restaurant brochure; it is a **state-machine-driven drop engine**. Every customer touchpoint, slot limit, inventory cap, receipt, and delivery manifest transitions automatically based on system timers and webhook events:

1. **Pre-Drop State (`Sun 8:00 PM – Thu 11:59 AM`):** Landing page displays live countdown to Thursday 12:00 PM MST, showcases the high-protein shareable menu, and captures SMS/Email waitlist signups.
2. **Agentic Drop Trigger (`Thu 12:00 PM MST`):** A scheduled cron job automatically flips the store state to `LIVE`, unlocks inventory caps, and fires personalized SMS/Email drop alerts with direct one-tap checkout links to the waitlist.
3. **Real-Time Slot & Inventory Guardrails:**
   - **Commissary Curbside (`Tier 1`):** Enforces 15-minute pickup slots (`4:45 PM`, `5:00 PM`, `5:15 PM`, `5:30 PM`), strictly capped at `8–10 orders` per window.
   - **Zone-Batched Delivery (`Tier 2`):** Validates Calgary postal code prefixes (`T2` / `T3`), applies flat `$7.00` delivery fee (automatically waived at `$75.00+` subtotal), and caps total route stops at `15 orders`.
   - **NW Calgary VIP Porch/Driveway (`Tier 3`):** Hidden/unlockable option strictly capped at **`5 vehicles/day`** to maintain 100% compliance with City of Calgary Home Occupation Class 2 traffic rules.
4. **Automated Post-Checkout Pipeline:** Stripe webhook triggers instant itemized PDF/HTML receipt generation, updates kitchen batch prep totals (`kg` of sirloin, chicken, sourdough pans), and queues scheduled SMS reminders (`Saturday 3:30 PM` "Your batch is hitting the deck oven").
5. **Auto-Close & Rollover (`Fri 8:00 PM` or `100% Sold Out`):** Automatically locks ordering, compiles the Saturday Kitchen Prep Sheet & Route Manifest, and resets the countdown for the following week.

---

## 2. Mobile-First Landing Page Architecture (`nasimskitchen.com` / `nasims.ca`)

### Visual & Typographic System (`@nasims`)
- **Canvas Background:** Deep Olive (`#3D4A3A`) alternating with Warm Cream (`#F5EFE6`) editorial cards.
- **Primary Typography:** `Fraunces` (Bold 700, `-0.02em` tracking) for hero headlines; `Work Sans` (400/500) for descriptions; `Space Mono` (400/700) for protein macros, prices, and countdown timers.
- **Logo Header:** Sticky minimalist glassmorphic top bar (`64px` height) featuring the custom **Nasim’s** Warm Cream wordmark with dual-tone flame apostrophe on the left, live drop status pill (`NEXT DROP: THU 12:00 PM` or `DROP LIVE • 14 BOXES LEFT`) in the center-right, and a slide-over Cart drawer trigger.

### Section-by-Section Wireframe & UX Flow

#### Section 1: Hero & Live Drop State Banner
- **Layout:** Full-bleed mobile viewport (`90svh`), rich dark-mood photography of fire-seared AAA Alberta sirloin, blistered sourdough square pie, and saffron tahdig on linen and cast iron.
- **Copy:**
  - *Eyebrow (`Space Mono`):* `CALGARY WEEKEND DROP • LIMITED BATCH`
  - *Headline (`Fraunces`):* **Live-Fire Protein. Hearth-Baked Craft.**
  - *Subheadline (`Work Sans`):* Generous 2-person shareable boxes engineered for 95g–115g of clean protein. Pre-order Thursday at noon. Pick up hot Saturday evening.
- **Dynamic Primary CTA:**
  - *When `WAITLIST_MODE`:* Inline phone/email capture input + **"Join Thursday VIP Drop List"** button (Terracotta Ember `#C85A32` fill, Warm Cream text).
  - *When `DROP_LIVE`:* **"Claim Your Saturday Box"** smooth-scroll anchor to the menu + live remaining batch meter.

#### Section 2: The Shareable High-Protein Menu Grid (Interactive Cards)
- **Layout:** Single-column cards on mobile (`max-width: 480px`), 2-column grid on tablet/desktop. Warm Cream (`#F5EFE6`) card surface with subtle Charred Iron (`#242220`) borders and Saffron Gold (`#C9963B`) macro badges.
- **Card Anatomy (Every SKU):**
  1. High-resolution overhead dish photo + Macro Pill (`95G PROTEIN • FEEDS 2`).
  2. Dish Title (`Fraunces`) + Price (`$38`).
  3. Ingredient & Engineering Breakdown (`Work Sans` — e.g., *"350g AAA Alberta Sirloin seared medium-rare, deck-oven rosemary Yukon potato batons, charred broccolini, side chimichurri"*).
  4. **Interactive Modifier Drawer / Quick-Add:**
     - Temperature/Spice selection (where applicable).
     - Upsell pairing prompt (*"Add Mama's Sourdough Twin-Pack (+$8)"* or *"Add Extra 200g Grilled Sirloin (+$15)"*).
     - Live stock badge (`6 left in batch`).

#### Section 3: Fulfillment & Slot Selector (Frictionless Checkout Drawer)
- **Step 1 — Choose Handoff Mode:**
  - **Option A: Commissary Curbside Pickup (Free)** — Select exact 15-min arrival window (`4:45 PM`, `5:00 PM`, `5:15 PM`, `5:30 PM`). Shows live slot availability (`3 of 8 spots left`).
  - **Option B: Calgary Zone Delivery ($7 flat • Free over $75)** — Instant postal code check (`T2*` / `T3*`); dynamically displays a progress bar (`"Add $14 more for FREE Saturday Delivery"`).
  - **Option C: NW Calgary VIP Express Pickup (Free)** — Strictly locked to `5` total orders per drop; automatically hides once 5/5 slots are claimed.
- **Step 2 — One-Tap Payment (Stripe Express Checkout):**
  - Apple Pay, Google Pay, and Link enabled at the top of the checkout sheet so mobile users complete payment in under 10 seconds.
  - Mandatory SMS opt-in checkbox pre-checked for curbside arrival & live driver ETA alerts.

#### Section 4: Craft, Macros & Reheating Assurance
- **3-Pillar Accordion / Horizontal Swipe Cards:**
  1. **55/45 Protein-First Ratio:** How whipped cottage-cheese/ricotta bases, 90/10 lean sirloin koobideh, and trimmed AAA cuts deliver 45g–58g protein per serving without heavy seed oils.
  2. **Engineered for Transit:** Vented clamshells, no-stick kabab bowls, and par-baked sourdough crusts designed to stay crisp and hot.
  3. **AHS Permitted & Batch-Crafted:** Prepared fresh Saturday afternoon in a permitted Calgary commercial kitchen; sealed at $\ge 60^\circ\text{C}$.

---

## 3. Relational Database Schema & Entity-Relationship Diagram (ERD)

Designed for **PostgreSQL** (Supabase / Neon) with row-level security and atomic database transactions to prevent overselling slots or protein inventory.

### Visual Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    DROPS ||--o{ DROP_INVENTORY : "allocates"
    DROPS ||--o{ PICKUP_SLOTS : "defines"
    DROPS ||--o{ ORDERS : "receives"
    MENU_ITEMS ||--o{ DROP_INVENTORY : "stocked_in"
    MENU_ITEMS ||--o{ ORDER_ITEMS : "ordered_as"
    CUSTOMERS ||--o{ ORDERS : "places"
    CUSTOMERS ||--o{ WAITLIST_SUBSCRIBERS : "subscribes"
    PICKUP_SLOTS ||--o{ ORDERS : "assigned_to"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    ORDERS ||--o| RECEIPTS : "generates"

    DROPS {
        uuid id PK
        string title "e.g., Drop #01 - Dec 19"
        enum status "DRAFT | WAITLIST | LIVE | SOLD_OUT | CLOSED | COMPLETED"
        timestamptz drop_opens_at "Thursday 12:00 PM MST"
        timestamptz drop_closes_at "Friday 8:00 PM MST"
        timestamptz service_date "Saturday Handoff Date"
        int max_delivery_stops "Default: 15"
        int max_vip_home_cars "Hard Cap: 5"
        decimal free_delivery_threshold "Default: 75.00"
        decimal flat_delivery_fee "Default: 7.00"
    }

    MENU_ITEMS {
        uuid id PK
        string sku "YB-STEAK-01"
        string name
        string slug
        text description
        enum category "MAIN_BOX | ADD_ON | DESSERT"
        decimal base_price
        int protein_grams
        int calories
        int carbs_grams
        int fat_grams
        int servings_per_box "Default: 2"
        string vessel_type "VENTED_CLAMSHELL | KRAFT_24OZ | SQUARE_BOX | FOIL_TRAY"
        jsonb prep_weights_grams "e.g., {sirloin: 350, potato: 250}"
        text reheating_instructions
        string image_url
        boolean is_active
        int sort_order
    }

    DROP_INVENTORY {
        uuid id PK
        uuid drop_id FK
        uuid menu_item_id FK
        int initial_cap
        int reserved_qty
        int sold_qty
        decimal price_override "Nullable"
    }

    PICKUP_SLOTS {
        uuid id PK
        uuid drop_id FK
        enum tier "COMMISSARY_CURBSIDE | VIP_NW_EXPRESS"
        time window_start
        time window_end
        int max_capacity "8-10 for Commissary, 5 max for VIP"
        int booked_count
        boolean is_hidden
    }

    CUSTOMERS {
        uuid id PK
        string full_name
        string phone_e164 UK
        string email
        string default_address
        string postal_code
        string delivery_zone "NW | NE | SW | SE | CENTRAL"
        int total_orders
        decimal lifetime_value
        timestamptz created_at
    }

    WAITLIST_SUBSCRIBERS {
        uuid id PK
        uuid customer_id FK
        string phone_e164 UK
        string email
        string preferred_zone
        enum status "ACTIVE | UNSUBSCRIBED"
        timestamptz last_notified_at
    }

    ORDERS {
        uuid id PK
        string order_number UK "e.g., NSM-1042"
        uuid drop_id FK
        uuid customer_id FK
        uuid pickup_slot_id FK
        enum fulfillment_type "COMMISSARY_PICKUP | ZONE_DELIVERY | VIP_NW_PICKUP"
        enum payment_status "PENDING | PAID | REFUNDED | FAILED"
        enum kitchen_status "QUEUED | PREPPING | IN_OVEN | PACKED | HANDED_OFF | DELIVERED"
        string stripe_payment_intent_id UK
        decimal subtotal
        decimal delivery_fee
        decimal gst_amount "5% Alberta GST"
        decimal total_paid
        int total_protein_grams
        string delivery_address
        string customer_notes
        timestamptz created_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid menu_item_id FK
        int quantity
        decimal unit_price
        jsonb selected_modifiers
    }

    RECEIPTS {
        uuid id PK
        uuid order_id FK
        string receipt_number UK
        string pdf_storage_url
        boolean email_sent
        boolean sms_sent
        timestamptz generated_at
    }
```

### Core Menu Seed Data (`MENU_ITEMS` Initial Configuration)

| SKU | Dish Name | Category | Portion Spec | Protein | Price (CAD) | Packaging Vessel |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `NSM-01` | **Nasim’s Steak Frites** | `MAIN_BOX` | 350g AAA Sirloin + Rosemary Oven Frites + Chimichurri | `95g` | `$38.00` | Vented Black Clamshell |
| `NSM-02` | **No-Stick Kabab Protein Bowl** | `MAIN_BOX` | 360g Lean Sirloin Koobideh & Joojeh + Saffron Tahdig | `105g` | `$31.00` | 24 oz Wide Kraft Bowl |
| `NSM-03` | **Sourdough Square Pan Pie** | `MAIN_BOX` | 10"×14" 48-Hr Crust + 250g Grilled Meat + Whipped Ricotta | `115g` | `$39.00` | Matte Square Pizza Box |
| `NSM-04` | ***Al Forno* Protein Pasta Tray** | `MAIN_BOX` | 2.2 lb High-Protein Rigatoni + 280g Charred Chicken/Beef | `110g` | `$34.00` | Foil Pan + Kraft Sleeve |
| `NSM-05` | **Lean Philly Roast Beef Melt** | `MAIN_BOX` | 12" Twin-Cut Sourdough Loaf + 320g Shaved Eye-of-Round | `95g` | `$28.00` | Vented Black Clamshell |
| `NSM-06` | **Greek-Yogurt Tiramisu Tray** | `DESSERT` | 2 Generous Squares (Skyr-Mascarpone Espresso Cream) | `24g` | `$14.00` | Square Dessert Carton |
| `NSM-07` | **Mama’s Sourdough Twin-Pack** | `ADD_ON` | 2 Hearth-Baked Artisan Flatbread Loaves | `18g` | `$8.00` | Branded Kraft Bread Bag |
| `NSM-08` | **Extra 200g Grilled Protein Cup** | `ADD_ON` | Choice of AAA Sirloin Cubes or Saffron Joojeh | `55g` | `$15.00` | 12 oz Kraft Side Cup |

---

## 4. The Agentic `/admin` Operations Dashboard

Protected via passwordless magic-link / passkey auth (`admin@nasimskitchen.com`), the `/admin` portal is engineered for **one-thumb mobile operation inside a busy kitchen** and automated background execution.

### Module 1: Autonomous Drop Command Center (`/admin/drops`)
- **One-Click "Clone & Schedule Next Drop":** Duplicates the previous week's menu caps and Saturday pickup windows, sets `drop_opens_at` to next Thursday `12:00 PM MST`, and arms the cron scheduler.
- **Live Telemetry Cards:**
  - Gross Revenue & Average Order Value (AOV) vs. Target (`$55+` benchmark).
  - Remaining Box Capacity by SKU + Pickup/Delivery Slot Utilization.
  - **Emergency Kill-Switch:** Instant toggle to pause ordering or mark any single SKU `SOLD_OUT` if an ingredient runs short.

### Module 2: Full Menu & Macro Studio (`/admin/menu`)
- **Visual CRUD Editor:** Add, edit, reorder, or archive dishes without touching code.
- **Automated Macro & Prep Calculator:** Entering raw protein/carb/fat weights automatically computes total box macros (`95g Protein`) and updates the `prep_weights_grams` JSON used by the kitchen production sheet.
- **Dynamic Pricing & Upsell Rules:** Configure item prices, active add-on pairings, and reheating instructions (which automatically populate on customer receipts).

### Module 3: Agentic Kitchen Prep & Batch Compiler (`/admin/kitchen`)
- **Zero-Math Production Aggregator:** Automatically sums all `PAID` orders into exact Saturday prep totals:
  - *Example Output:* `14.2 kg AAA Sirloin (Cube/Slice) • 8.6 kg Ground 90/10 Sirloin (Koobideh) • 18 Par-Baked 10x14 Sourdough Pans • 14 Foil Pasta Trays`.
- **Packaging Pick-List:** Exact count of Vented Clamshells, 24 oz Kraft Bowls, Square Boxes, and 2 oz Chimichurri cups needed before leaving storage.
- **Tap-to-Advance Kitchen Board:** Large high-contrast cards (`QUEUED → IN_OVEN → PACKED → HANDED_OFF`). Tapping `PACKED` triggers an automated SMS to curbside customers: *"Your Nasim's box is packed hot and sealed! Text HERE when you pull into the commissary lot."*

### Module 4: Automated Receipt & Invoice Engine (`/admin/orders`)
- **Event-Driven Receipt Generation:** Upon `stripe.checkout.session.completed`, a serverless worker generates a branded Warm Cream & Deep Olive PDF receipt (`NSM-1042.pdf`) containing:
  - Alberta 5% GST breakdown (`GST #` field ready).
  - Itemized dishes with protein counts.
  - Exact pickup slot address/instructions or delivery window.
  - **Tailored Reheating Guide** pulled dynamically from the exact SKUs the customer ordered.
- **1-Click Refund / Slot Reassignment:** Issue partial or full Stripe refunds or move a customer between pickup windows with automatic SMS confirmation.

### Module 5: Route-Optimized Delivery & Curbside Manifest (`/admin/logistics`)
- **Curbside Check-In Queue:** Displays incoming cars sorted by 15-minute slot (`4:45`, `5:00`, `5:15`, `5:30`) with phone numbers and bag numbers (`Bag #04`) for 20-second handoffs.
- **1-Tap Route Optimizer:** Clusters all `ZONE_DELIVERY` orders geographically (`NW → North → Central → SW`) and exports a multi-stop Google Maps / Apple Maps link + printable driver bag manifest.

### Module 6: Waitlist & Retention Automation (`/admin/marketing`)
- **Automated Drop Blast:** Fires segmented SMS (Twilio) and Email (Resend) campaigns at `Thu 12:00 PM MST` with personalized checkout tokens.
- **Post-Drop Feedback & Repeat Loop:** Automatically sends a single-question SMS on `Sunday at 11:00 AM`: *"How was last night's Nasim's box? Reply 1–5 (or tell us what you want on next week's menu)"*—logging replies directly into the admin dashboard.

---

## 5. Antigravity Agentic Implementation Prompt & Stack Blueprint

Use the following technical stack and agentic automation rules when generating the codebase in Antigravity:

- **Framework:** Next.js 15 (App Router) + TypeScript + Tailwind CSS (configured with `@nasims` design tokens).
- **Database & Auth:** Supabase (PostgreSQL + Row-Level Security + Supabase Auth for `/admin` + Supabase Storage for generated PDF receipts).
- **Payments:** Stripe Checkout / Payment Element with Apple Pay & Google Pay enabled; atomic Postgres RPC function (`reserve_drop_order`) to decrement `DROP_INVENTORY` and `PICKUP_SLOTS` simultaneously inside a single transaction so concurrent Thursday-noon buyers can never overbook a slot.
- **Background Cron & Webhooks:**
  - `/api/webhooks/stripe` — Verifies signature, marks order `PAID`, generates PDF receipt (`@react-pdf/renderer`), sends email (Resend) + SMS (Twilio).
  - `/api/cron/drop-scheduler` — Runs every 5 minutes to transition drop states (`WAITLIST → LIVE` on Thursday 12:00 PM; `LIVE → CLOSED` on Friday 8:00 PM) and dispatch waitlist notifications.
  - `/api/webhooks/twilio-inbound` — Parses `"HERE"` texts from curbside customers and highlights their bag card in bright Saffron Gold on `/admin/logistics`.


---

## 6. Production v2 Refinements & Multi-Week Archive ERD (Live on `nasims.ca`)

This section records the production refinements implemented on **https://nasims.ca** based on operational review:

- **Typography & UX:** Upgraded to **`Plus Jakarta Sans`** (display) + **`Inter`** (`tabular-nums`) for maximum mobile legibility; removed cluttered food-customization modals in favor of **1-tap Add to Box** cards with inline **`Beef` / `Chicken` / `Beef & Chicken`** pills where applicable.
- **Urgency & Tight 24-Hour Drop Window:** Ordering opens **Thursday 12:00 PM MST** (11:45 AM for VIP Early-Access waitlist members) and locks **Friday 12:00 PM MST** (or when the 60-box batch sells out).
- **Saturday Afternoon Handoff & Clean Positioning:** Earliest pickup starts **Saturday 12:30 PM** (`12:30–4:15 PM` afternoon windows); all copy uses **Permitted Food Service** / **Saturday Kitchen Pickup** (no "commissary" or "48-hour sourdough" terms), and **NW Calgary VIP Express Pickup** is explicitly defined (20-second NW driveway handoff, max 5 cars/drop, exact NW address texted 2 hours prior).
- **Payments & Inquiries:** **Square Canada** (`2.8% + $0.30 CAD`, Apple Pay & Google Pay, 5% AB GST); all inquiries, automations, and operator auth unified under **`vmnasims@gmail.com`**.
- **Security & Hidden `/admin`:** All `/admin` links removed from public storefront; `/admin`, `/api/admin`, and `GET /api/orders` locked behind server-verified `HttpOnly` HMAC-SHA256 signed session cookies.
- **Permanent Multi-Week Cloud Persistence (Private Vercel Blob + Immutable Weekly Archives):**
  - Live multi-week state (`active_drop_id`, `drops[]`, `menu[]`, `slots[]`, `orders[]`, `waitlist[]`) is durably stored in **Private Vercel Blob (`nasims-data`, S3-backed)** at `nasims/state.json`.
  - Every `Order` and `PickupSlot` is scoped by `drop_id` so switching or scheduling future weeks **never overwrites past weekly orders**.
  - Archiving a completed week stamps `archived_at` and writes an **immutable weekly accounting snapshot** to `nasims/archives/<drop_id>.json`.

```mermaid
erDiagram
    STORAGE_SNAPSHOT ||--|{ DROPS : "tracks_all_weeks"
    DROPS ||--o{ PICKUP_SLOTS : "scopes_saturday_windows"
    DROPS ||--o{ ORDERS : "scopes_weekly_orders"
    DROPS ||--o| WEEKLY_ARCHIVE_BLOB : "writes_immutable_json"
    MENU_ITEMS ||--o{ ORDER_ITEMS : "ordered_as"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    ORDERS }o--|| CUSTOMER_CRM_VIEW : "aggregates_ltv"
```
