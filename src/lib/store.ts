import {
  DropConfig,
  DropStoreSnapshot,
  FeedbackEntry,
  FulfillmentType,
  KitchenStatus,
  MenuItem,
  Order,
  OrderItem,
  PaymentProviderId,
  PickupSlot,
  WaitlistSubscriber,
} from "./types";

/**
 * Tight 24-Hour Weekly Batch Window:
 * Opens Thursday 12:00 PM MST -> Closes Friday 12:00 PM MST (or when 60 boxes sell out).
 * VIP Waitlist members receive early-access SMS at Thursday 11:45 AM MST.
 * Earliest Saturday pickup starts at 12:30 PM (Saturday Afternoon).
 */
const initialDrop: DropConfig = {
  id: "drop-01",
  title: "Batch #01 — Saturday Afternoon Drop",
  drop_number: 1,
  status: "LIVE",
  drop_opens_at: "2026-12-17T19:00:00Z", // Thu 12:00 PM MST
  drop_closes_at: "2026-12-18T19:00:00Z", // Fri 12:00 PM MST (tight 24-hour window!)
  service_date: "2026-12-19T19:30:00Z", // Sat Dec 19, 12:30 PM MST
  service_date_label: "Saturday, Dec 19",
  pickup_location_label: "Permitted Calgary Kitchen • 16 Ave & Centre St N",
  weekly_box_cap: 60,
  max_delivery_stops: 15,
  booked_delivery_stops: 9,
  max_vip_home_cars: 5,
  free_delivery_threshold: 75,
  flat_delivery_fee: 7,
  gst_rate: 0.05,
  active_payment_provider: "SQUARE",
};

const initialMenu: MenuItem[] = [
  {
    id: "item-nsm-01",
    sku: "NSM-01",
    name: "Nasim’s Steak Frites",
    slug: "nasims-steak-frites",
    tagline: "Live-Fire AAA Alberta Sirloin",
    description:
      "350g AAA Alberta Sirloin seared over live charcoal, rosemary Yukon potato batons, charred broccolini, and fresh house chimichurri.",
    category: "MAIN_BOX",
    base_price: 38,
    protein_grams: 95,
    calories: 1180,
    carbs_grams: 68,
    fat_grams: 46,
    servings_per_box: 2,
    vessel_type: "VENTED_CLAMSHELL",
    vessel_label: "Vented Heat-Retaining Box",
    prep_weights_grams: {
      "AAA Alberta Sirloin (g)": 350,
      "Yukon Potato Batons (g)": 280,
      "Charred Broccolini (g)": 140,
      "Chimichurri Cup (2 oz)": 1,
    },
    reheating_instructions:
      "Crisp rosemary potatoes in an air fryer or 425°F oven for 4 min. Warm sliced sirloin gently for 60–90 sec and spoon chimichurri on top.",
    image_url: "/images/nsm-01-steak-frites.jpg",
    is_active: true,
    sort_order: 1,
    initial_cap: 14,
    sold_qty: 10,
  },
  {
    id: "item-nsm-02",
    sku: "NSM-02",
    name: "Charred Kabab Protein Bowl",
    slug: "charred-kabab-protein-bowl",
    tagline: "Lean Koobideh, Saffron Chicken & Crispy Tahdig",
    description:
      "360g flame-grilled lean 90/10 sirloin koobideh and/or saffron joojeh chicken over steamed basmati topped with golden saffron tahdig, blistered tomatoes, and sumac onions.",
    category: "MAIN_BOX",
    base_price: 31,
    protein_grams: 105,
    calories: 1120,
    carbs_grams: 82,
    fat_grams: 34,
    servings_per_box: 2,
    vessel_type: "KRAFT_24OZ",
    vessel_label: "24 oz Wide Kraft Bowl",
    prep_weights_grams: {
      "Kabab Protein (g)": 360,
      "Saffron Basmati & Tahdig (g)": 260,
    },
    reheating_instructions:
      "Lift the crispy tahdig aside before warming the bowl covered for 2 min, then set the crisp tahdig back on top with sumac and fresh lemon.",
    image_url: "/images/nsm-02-kabab-bowl.jpg",
    is_active: true,
    sort_order: 2,
    initial_cap: 14,
    sold_qty: 11,
    protein_choices: ["Beef & Chicken", "Beef", "Chicken"],
  },
  {
    id: "item-nsm-03",
    sku: "NSM-03",
    name: "Hearth-Baked Square Pan Pie",
    slug: "hearth-baked-square-pan-pie",
    tagline: '10"×14" Crisp Pan Crust & Whipped Ricotta',
    description:
      '10"×14" golden-edge hearth-baked square pan pie loaded with 250g char-grilled protein, high-protein whipped ricotta dollops, San Marzano tomato sauce, and fresh basil.',
    category: "MAIN_BOX",
    base_price: 39,
    protein_grams: 115,
    calories: 1460,
    carbs_grams: 118,
    fat_grams: 48,
    servings_per_box: 2,
    vessel_type: "SQUARE_BOX",
    vessel_label: "Matte Square Pizza Box",
    prep_weights_grams: {
      "Par-Baked 10x14 Square Pan Crust": 1,
      "Char-Grilled Protein Topping (g)": 250,
      "Whipped High-Protein Ricotta (g)": 120,
    },
    reheating_instructions:
      "Slide squares directly onto a 450°F oven rack or hot skillet for 4–5 minutes until the bottom snaps crisp and the edges sizzle.",
    image_url: "/images/nsm-03-sourdough-pie.jpg",
    is_active: true,
    sort_order: 3,
    initial_cap: 12,
    sold_qty: 9,
    protein_choices: ["Beef & Chicken", "Beef", "Chicken"],
  },
  {
    id: "item-nsm-04",
    sku: "NSM-04",
    name: "Al Forno Protein Pasta Tray",
    slug: "al-forno-protein-pasta-tray",
    tagline: "2.2 lb Oven-Baked High-Protein Rigatoni",
    description:
      "2.2 lb high-protein rigatoni baked in roasted tomato-ricotta cream, stacked with 280g flame-charred protein, fresh basil, and bubbling golden mozzarella.",
    category: "MAIN_BOX",
    base_price: 34,
    protein_grams: 110,
    calories: 1320,
    carbs_grams: 112,
    fat_grams: 38,
    servings_per_box: 2,
    vessel_type: "FOIL_TRAY",
    vessel_label: "Oven-Safe Foil Pan",
    prep_weights_grams: {
      "Foil Pasta Tray (2.2 lb)": 1,
      "Charred Protein (g)": 280,
      "Whipped Ricotta-Tomato Base (g)": 300,
    },
    reheating_instructions:
      "Remove lid and bake directly in the foil pan at 400°F for 10 minutes until bubbling hot at the edges.",
    image_url: "/images/nsm-04-pasta-tray.jpg",
    is_active: true,
    sort_order: 4,
    initial_cap: 10,
    sold_qty: 7,
    protein_choices: ["Beef & Chicken", "Beef", "Chicken"],
  },
  {
    id: "item-nsm-05",
    sku: "NSM-05",
    name: "Lean Philly Roast Beef Melt",
    slug: "lean-philly-roast-beef-melt",
    tagline: '12" Twin-Cut Hearth-Baked Loaf',
    description:
      '12" crusty twin-cut hearth-baked loaf stacked with 320g thinly shaved lean eye-of-round roast beef, caramelized onions, melted aged provolone, and warm rosemary jus.',
    category: "MAIN_BOX",
    base_price: 28,
    protein_grams: 95,
    calories: 1040,
    carbs_grams: 78,
    fat_grams: 32,
    servings_per_box: 2,
    vessel_type: "VENTED_CLAMSHELL",
    vessel_label: "Vented Heat-Retaining Box",
    prep_weights_grams: {
      "Shaved Eye-of-Round Roast Beef (g)": 320,
      '12" Hearth-Baked Loaf': 1,
      "Rosemary Jus Cup (2 oz)": 1,
    },
    reheating_instructions:
      "Toast halves at 400°F for 5 minutes until crisp and melty, then dip into warmed rosemary jus.",
    image_url: "/images/nsm-05-philly-melt.jpg",
    is_active: true,
    sort_order: 5,
    initial_cap: 10,
    sold_qty: 8,
  },
  {
    id: "item-nsm-06",
    sku: "NSM-06",
    name: "Greek-Yogurt Tiramisu Tray",
    slug: "greek-yogurt-tiramisu-tray",
    tagline: "Skyr-Mascarpone Espresso Cream • 2 Squares",
    description:
      "Two generous artisanal tiramisu squares layered with whipped Icelandic Skyr-mascarpone cream, dark espresso ladyfingers, and Dutch cocoa.",
    category: "DESSERT",
    base_price: 14,
    protein_grams: 24,
    calories: 480,
    carbs_grams: 46,
    fat_grams: 18,
    servings_per_box: 2,
    vessel_type: "DESSERT_CARTON",
    vessel_label: "Square Dessert Box",
    prep_weights_grams: {
      "Tiramisu Tray (2 Squares)": 1,
    },
    reheating_instructions: "Serve chilled straight from the fridge.",
    image_url: "/images/nsm-06-tiramisu.jpg",
    is_active: true,
    sort_order: 6,
    initial_cap: 16,
    sold_qty: 10,
  },
  {
    id: "item-nsm-07",
    sku: "NSM-07",
    name: "Mama’s Hearth Flatbread Twin-Pack",
    slug: "mamas-hearth-flatbread-twin-pack",
    tagline: "2 Fresh Hearth-Baked Artisan Flatbreads",
    description:
      "Two fresh hearth-baked blistered flatbread loaves brushed with cold-pressed olive oil and flaky Maldon sea salt. Built for tearing and dipping.",
    category: "ADD_ON",
    base_price: 8,
    protein_grams: 18,
    calories: 460,
    carbs_grams: 82,
    fat_grams: 6,
    servings_per_box: 2,
    vessel_type: "KRAFT_BREAD_BAG",
    vessel_label: "Branded Kraft Bread Bag",
    prep_weights_grams: {
      "Hearth Flatbread Loaf": 2,
    },
    reheating_instructions:
      "Warm directly on a 425°F oven rack for 3 minutes for a crackling crust.",
    image_url: "/images/nsm-07-sourdough-twin.jpg",
    is_active: true,
    sort_order: 7,
    initial_cap: 24,
    sold_qty: 15,
  },
  {
    id: "item-nsm-08",
    sku: "NSM-08",
    name: "Extra 200g Grilled Protein Cup",
    slug: "extra-200g-grilled-protein-cup",
    tagline: "Boost Any Box Past 150g Total Protein",
    description:
      "A clean 200g side cup of live-fire AAA Alberta sirloin cubes, saffron joojeh chicken, or a 50/50 mix.",
    category: "ADD_ON",
    base_price: 15,
    protein_grams: 55,
    calories: 320,
    carbs_grams: 2,
    fat_grams: 10,
    servings_per_box: 2,
    vessel_type: "KRAFT_12OZ_CUP",
    vessel_label: "12 oz Kraft Side Cup",
    prep_weights_grams: {
      "Extra Grilled Protein (g)": 200,
    },
    reheating_instructions:
      "Warm gently in a hot skillet for 60 seconds with a splash of chimichurri or broth.",
    image_url: "/images/nsm-08-protein-cup.jpg",
    is_active: true,
    sort_order: 8,
    initial_cap: 20,
    sold_qty: 12,
    protein_choices: ["Beef", "Chicken", "Beef & Chicken"],
  },
];

// Saturday Afternoon Pickup Windows (starting 12:30 PM — never too late!)
const initialSlots: PickupSlot[] = [
  {
    id: "slot-1230",
    drop_id: "drop-01",
    tier: "KITCHEN_PICKUP",
    label: "12:30 PM – 1:15 PM",
    window_start: "12:30",
    window_end: "13:15",
    max_capacity: 10,
    booked_count: 7,
    is_hidden: false,
  },
  {
    id: "slot-1315",
    drop_id: "drop-01",
    tier: "KITCHEN_PICKUP",
    label: "1:15 PM – 2:00 PM",
    window_start: "13:15",
    window_end: "14:00",
    max_capacity: 10,
    booked_count: 8,
    is_hidden: false,
  },
  {
    id: "slot-1400",
    drop_id: "drop-01",
    tier: "KITCHEN_PICKUP",
    label: "2:00 PM – 2:45 PM",
    window_start: "14:00",
    window_end: "14:45",
    max_capacity: 10,
    booked_count: 5,
    is_hidden: false,
  },
  {
    id: "slot-1445",
    drop_id: "drop-01",
    tier: "KITCHEN_PICKUP",
    label: "2:45 PM – 3:30 PM",
    window_start: "14:45",
    window_end: "15:30",
    max_capacity: 10,
    booked_count: 4,
    is_hidden: false,
  },
  {
    id: "slot-1530",
    drop_id: "drop-01",
    tier: "KITCHEN_PICKUP",
    label: "3:30 PM – 4:15 PM",
    window_start: "15:30",
    window_end: "16:15",
    max_capacity: 10,
    booked_count: 3,
    is_hidden: false,
  },
  {
    id: "slot-vip-nw",
    drop_id: "drop-01",
    tier: "VIP_NW_EXPRESS",
    label: "1:00 PM – 3:00 PM (NW Express)",
    window_start: "13:00",
    window_end: "15:00",
    max_capacity: 5,
    booked_count: 3,
    is_hidden: false,
  },
];

const initialOrders: Order[] = [
  {
    id: "ord-1041",
    order_number: "NSM-1041",
    bag_number: "Bag #01",
    drop_id: "drop-01",
    customer_name: "Darius K.",
    customer_phone: "+14035550141",
    customer_email: "darius.k@example.ca",
    fulfillment_type: "KITCHEN_PICKUP",
    pickup_slot_id: "slot-1230",
    pickup_slot_label: "12:30 PM – 1:15 PM",
    payment_status: "PAID",
    payment_provider: "SQUARE",
    payment_reference: "SQ-NSM-1041",
    kitchen_status: "PACKED",
    curbside_arrived: true,
    curbside_arrived_at: "2026-12-19T19:35:00Z",
    subtotal: 77,
    delivery_fee: 0,
    gst_amount: 3.85,
    total_paid: 80.85,
    total_protein_grams: 210,
    sms_opt_in: true,
    items: [
      {
        menu_item_id: "item-nsm-01",
        sku: "NSM-01",
        name: "Nasim’s Steak Frites",
        quantity: 1,
        unit_price: 38,
        protein_grams: 95,
      },
      {
        menu_item_id: "item-nsm-03",
        sku: "NSM-03",
        name: "Hearth-Baked Square Pan Pie",
        quantity: 1,
        unit_price: 39,
        protein_grams: 115,
        protein_choice: "Beef & Chicken",
      },
    ],
    created_at: "2026-12-17T19:03:12Z",
  },
  {
    id: "ord-1042",
    order_number: "NSM-1042",
    bag_number: "Bag #02",
    drop_id: "drop-01",
    customer_name: "Hannah M.",
    customer_phone: "+14035550188",
    customer_email: "hannah.m@example.ca",
    fulfillment_type: "ZONE_DELIVERY",
    delivery_address: "1420 Kensington Rd NW, Calgary",
    postal_code: "T2N 3P9",
    delivery_zone: "NW",
    payment_status: "PAID",
    payment_provider: "SQUARE",
    payment_reference: "SQ-NSM-1042",
    kitchen_status: "IN_OVEN",
    subtotal: 79,
    delivery_fee: 0,
    gst_amount: 3.95,
    total_paid: 82.95,
    total_protein_grams: 239,
    sms_opt_in: true,
    items: [
      {
        menu_item_id: "item-nsm-02",
        sku: "NSM-02",
        name: "Charred Kabab Protein Bowl",
        quantity: 1,
        unit_price: 31,
        protein_grams: 105,
        protein_choice: "Beef & Chicken",
      },
      {
        menu_item_id: "item-nsm-04",
        sku: "NSM-04",
        name: "Al Forno Protein Pasta Tray",
        quantity: 1,
        unit_price: 34,
        protein_grams: 110,
        protein_choice: "Chicken",
      },
      {
        menu_item_id: "item-nsm-06",
        sku: "NSM-06",
        name: "Greek-Yogurt Tiramisu Tray",
        quantity: 1,
        unit_price: 14,
        protein_grams: 24,
      },
    ],
    created_at: "2026-12-17T19:08:45Z",
  },
  {
    id: "ord-1043",
    order_number: "NSM-1043",
    bag_number: "Bag #03",
    drop_id: "drop-01",
    customer_name: "Trevor B.",
    customer_phone: "+14035550192",
    customer_email: "trevor.b@example.ca",
    fulfillment_type: "VIP_NW_PICKUP",
    pickup_slot_id: "slot-vip-nw",
    pickup_slot_label: "1:00 PM – 3:00 PM (NW Express)",
    payment_status: "PAID",
    payment_provider: "SQUARE",
    payment_reference: "SQ-NSM-1043",
    kitchen_status: "PREPPING",
    subtotal: 61,
    delivery_fee: 0,
    gst_amount: 3.05,
    total_paid: 64.05,
    total_protein_grams: 168,
    sms_opt_in: true,
    items: [
      {
        menu_item_id: "item-nsm-01",
        sku: "NSM-01",
        name: "Nasim’s Steak Frites",
        quantity: 1,
        unit_price: 38,
        protein_grams: 95,
      },
      {
        menu_item_id: "item-nsm-08",
        sku: "NSM-08",
        name: "Extra 200g Grilled Protein Cup",
        quantity: 1,
        unit_price: 15,
        protein_grams: 55,
        protein_choice: "Beef",
      },
      {
        menu_item_id: "item-nsm-07",
        sku: "NSM-07",
        name: "Mama’s Hearth Flatbread Twin-Pack",
        quantity: 1,
        unit_price: 8,
        protein_grams: 18,
      },
    ],
    created_at: "2026-12-17T19:14:22Z",
  },
  {
    id: "ord-1044",
    order_number: "NSM-1044",
    bag_number: "Bag #04",
    drop_id: "drop-01",
    customer_name: "Sana R.",
    customer_phone: "+14035550164",
    customer_email: "sana.r@example.ca",
    fulfillment_type: "ZONE_DELIVERY",
    delivery_address: "2118 33 Ave SW, Marda Loop, Calgary",
    postal_code: "T2T 1Z6",
    delivery_zone: "SW",
    payment_status: "PAID",
    payment_provider: "SQUARE",
    payment_reference: "SQ-NSM-1044",
    kitchen_status: "QUEUED",
    subtotal: 67,
    delivery_fee: 7,
    gst_amount: 3.7,
    total_paid: 77.7,
    total_protein_grams: 210,
    sms_opt_in: true,
    items: [
      {
        menu_item_id: "item-nsm-05",
        sku: "NSM-05",
        name: "Lean Philly Roast Beef Melt",
        quantity: 1,
        unit_price: 28,
        protein_grams: 95,
      },
      {
        menu_item_id: "item-nsm-03",
        sku: "NSM-03",
        name: "Hearth-Baked Square Pan Pie",
        quantity: 1,
        unit_price: 39,
        protein_grams: 115,
        protein_choice: "Beef",
      },
    ],
    created_at: "2026-12-17T19:21:09Z",
  },
];

const initialWaitlist: WaitlistSubscriber[] = [
  {
    id: "wl-1",
    first_name: "Maya",
    phone_e164: "+14035550111",
    email: "maya.t@calgary.ca",
    preferred_zone: "NW",
    vip_number: 138,
    status: "ACTIVE",
    created_at: "2026-12-10T18:10:00Z",
    last_notified_at: "2026-12-17T18:45:00Z",
  },
  {
    id: "wl-2",
    first_name: "Liam",
    phone_e164: "+14035550122",
    email: "liam.g@example.ca",
    preferred_zone: "CENTRAL",
    vip_number: 139,
    status: "ACTIVE",
    created_at: "2026-12-11T21:45:00Z",
    last_notified_at: "2026-12-17T18:45:00Z",
  },
  {
    id: "wl-3",
    first_name: "Farah",
    phone_e164: "+14035550133",
    email: "farah.n@example.ca",
    preferred_zone: "SW",
    vip_number: 140,
    status: "ACTIVE",
    created_at: "2026-12-12T04:12:00Z",
    last_notified_at: "2026-12-17T18:45:00Z",
  },
];

const initialFeedback: FeedbackEntry[] = [
  {
    id: "fb-1",
    order_number: "NSM-1019",
    customer_name: "Darius K.",
    rating: 5,
    message: "5 — Steak frites stayed crisp and juicy. Saturday afternoon pickup was super easy!",
    received_at: "2026-12-13T18:04:00Z",
  },
  {
    id: "fb-2",
    order_number: "NSM-1024",
    customer_name: "Hannah M.",
    rating: 5,
    message: "5 — Easily fed both of us after our Saturday workout. Tiramisu macros are unreal.",
    received_at: "2026-12-13T18:19:00Z",
  },
];

declare global {
  // eslint-disable-next-line no-var
  var __NASIMS_STORE_V2__: DropStoreSnapshot | undefined;
}

function createInitialStore(): DropStoreSnapshot {
  return {
    drop: structuredClone(initialDrop),
    menu: structuredClone(initialMenu),
    slots: structuredClone(initialSlots),
    orders: structuredClone(initialOrders),
    waitlist: structuredClone(initialWaitlist),
    feedback: structuredClone(initialFeedback),
  };
}

export function getStore(): DropStoreSnapshot {
  if (!globalThis.__NASIMS_STORE_V2__) {
    globalThis.__NASIMS_STORE_V2__ = createInitialStore();
  }
  return globalThis.__NASIMS_STORE_V2__;
}

export function validateCalgaryPostalCode(raw: string): {
  valid: boolean;
  normalized: string;
  zone?: "NW" | "NE" | "SW" | "SE" | "CENTRAL";
  reason?: string;
} {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (cleaned.length < 3) {
    return {
      valid: false,
      normalized: cleaned,
      reason: "Enter a Calgary postal code (e.g. T2N 1N4 or T3A 2K8).",
    };
  }
  const formatted =
    cleaned.length >= 6 ? `${cleaned.slice(0, 3)} ${cleaned.slice(3, 6)}` : cleaned;

  if (!cleaned.startsWith("T2") && !cleaned.startsWith("T3")) {
    return {
      valid: false,
      normalized: formatted,
      reason:
        "Zone delivery currently covers Calgary T2 & T3 postal codes. Select Saturday Kitchen Pickup for free!",
    };
  }

  const fsa = cleaned.slice(0, 3);
  let zone: "NW" | "NE" | "SW" | "SE" | "CENTRAL" = "CENTRAL";
  if (["T2N", "T2L", "T2K", "T3A", "T3B", "T3G", "T3L", "T3P", "T3R"].includes(fsa)) {
    zone = "NW";
  } else if (["T2E", "T2A", "T1Y", "T3J", "T3K", "T3N"].includes(fsa)) {
    zone = "NE";
  } else if (["T2T", "T2V", "T2W", "T2Y", "T3C", "T3E", "T3H"].includes(fsa)) {
    zone = "SW";
  } else if (["T2G", "T2H", "T2J", "T2X", "T2Z", "T3M", "T3S"].includes(fsa)) {
    zone = "SE";
  }

  return { valid: true, normalized: formatted, zone };
}

export interface CreateOrderInput {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  fulfillment_type: FulfillmentType;
  pickup_slot_id?: string;
  delivery_address?: string;
  postal_code?: string;
  customer_notes?: string;
  sms_opt_in: boolean;
  payment_provider?: PaymentProviderId;
  items: {
    sku: string;
    quantity: number;
    protein_choice?: string;
  }[];
}

export function reserveAndCreateOrder(input: CreateOrderInput): {
  ok: boolean;
  order?: Order;
  error?: string;
} {
  const store = getStore();

  if (store.drop.status !== "LIVE") {
    return {
      ok: false,
      error: "This week’s batch is closed. Join the VIP Early-Access List for Thursday 11:45 AM!",
    };
  }

  if (!input.items.length) {
    return { ok: false, error: "Your box is empty." };
  }

  const resolvedItems: OrderItem[] = [];
  let subtotal = 0;
  let totalProtein = 0;

  for (const req of input.items) {
    const skuItem = store.menu.find((m) => m.sku === req.sku && m.is_active);
    if (!skuItem) {
      return { ok: false, error: `Item ${req.sku} is no longer available.` };
    }
    const remaining = skuItem.initial_cap - skuItem.sold_qty;
    if (req.quantity <= 0 || req.quantity > remaining) {
      return {
        ok: false,
        error: `Only ${remaining} remaining for ${skuItem.name}.`,
      };
    }
    subtotal += skuItem.base_price * req.quantity;
    totalProtein += skuItem.protein_grams * req.quantity;
    resolvedItems.push({
      menu_item_id: skuItem.id,
      sku: skuItem.sku,
      name: skuItem.name,
      quantity: req.quantity,
      unit_price: skuItem.base_price,
      protein_grams: skuItem.protein_grams,
      protein_choice: req.protein_choice,
    });
  }

  let slot: PickupSlot | undefined;
  let deliveryFee = 0;
  let deliveryZone: "NW" | "NE" | "SW" | "SE" | "CENTRAL" | undefined;
  let normalizedPostal: string | undefined;

  if (input.fulfillment_type === "ZONE_DELIVERY") {
    if (store.drop.booked_delivery_stops >= store.drop.max_delivery_stops) {
      return {
        ok: false,
        error: "All 15 Saturday delivery stops are claimed. Switch to free Saturday Kitchen Pickup!",
      };
    }
    const check = validateCalgaryPostalCode(input.postal_code ?? "");
    if (!check.valid) {
      return { ok: false, error: check.reason ?? "Invalid Calgary postal code." };
    }
    normalizedPostal = check.normalized;
    deliveryZone = check.zone;
    deliveryFee =
      subtotal >= store.drop.free_delivery_threshold ? 0 : store.drop.flat_delivery_fee;
  } else {
    slot = store.slots.find((s) => s.id === input.pickup_slot_id);
    if (!slot) {
      return { ok: false, error: "Please select a Saturday afternoon pickup window." };
    }
    if (slot.booked_count >= slot.max_capacity) {
      return {
        ok: false,
        error:
          slot.tier === "VIP_NW_EXPRESS"
            ? "NW Calgary VIP Express (max 5 cars/drop) is full. Please choose Saturday Kitchen Pickup."
            : `Window ${slot.label} just filled up. Please pick another Saturday afternoon slot.`,
      };
    }
  }

  for (const req of input.items) {
    const skuItem = store.menu.find((m) => m.sku === req.sku)!;
    skuItem.sold_qty += req.quantity;
  }

  if (input.fulfillment_type === "ZONE_DELIVERY") {
    store.drop.booked_delivery_stops += 1;
  } else if (slot) {
    slot.booked_count += 1;
    if (slot.tier === "VIP_NW_EXPRESS" && slot.booked_count >= slot.max_capacity) {
      slot.is_hidden = true;
    }
  }

  const gstAmount = Number(((subtotal + deliveryFee) * store.drop.gst_rate).toFixed(2));
  const totalPaid = Number((subtotal + deliveryFee + gstAmount).toFixed(2));
  const nextNumber = 1041 + store.orders.length;
  const bagNum = String(store.orders.length + 1).padStart(2, "0");

  const order: Order = {
    id: `ord-${nextNumber}`,
    order_number: `NSM-${nextNumber}`,
    bag_number: `Bag #${bagNum}`,
    drop_id: store.drop.id,
    customer_name: input.customer_name.trim(),
    customer_phone: input.customer_phone.trim(),
    customer_email: input.customer_email.trim(),
    fulfillment_type: input.fulfillment_type,
    pickup_slot_id: slot?.id,
    pickup_slot_label: slot?.label,
    delivery_address: input.delivery_address?.trim(),
    postal_code: normalizedPostal,
    delivery_zone: deliveryZone,
    payment_status: "PAID",
    payment_provider: input.payment_provider ?? store.drop.active_payment_provider,
    payment_reference: `SQ-NSM-${nextNumber}`,
    kitchen_status: "QUEUED",
    subtotal,
    delivery_fee: deliveryFee,
    gst_amount: gstAmount,
    total_paid: totalPaid,
    total_protein_grams: totalProtein,
    customer_notes: input.customer_notes?.trim(),
    sms_opt_in: input.sms_opt_in,
    items: resolvedItems,
    created_at: new Date().toISOString(),
  };

  store.orders.unshift(order);

  const remainingMains = store.menu
    .filter((m) => m.category === "MAIN_BOX" && m.is_active)
    .reduce((acc, m) => acc + Math.max(0, m.initial_cap - m.sold_qty), 0);
  if (remainingMains === 0) {
    store.drop.status = "SOLD_OUT";
  }

  return { ok: true, order };
}

export function addWaitlistSubscriber(input: {
  first_name?: string;
  phone_e164: string;
  email: string;
  preferred_zone?: string;
}): WaitlistSubscriber {
  const store = getStore();
  const existing = store.waitlist.find(
    (w) =>
      (input.email && w.email.toLowerCase() === input.email.toLowerCase()) ||
      (input.phone_e164 && w.phone_e164 === input.phone_e164)
  );
  if (existing) {
    existing.status = "ACTIVE";
    if (input.first_name) existing.first_name = input.first_name.trim();
    if (input.preferred_zone) existing.preferred_zone = input.preferred_zone;
    return existing;
  }
  const nextVip = 138 + store.waitlist.length;
  const sub: WaitlistSubscriber = {
    id: `wl-${Date.now()}`,
    first_name: input.first_name?.trim() || undefined,
    phone_e164: input.phone_e164.trim(),
    email: input.email.trim(),
    preferred_zone: input.preferred_zone || "NW",
    vip_number: nextVip,
    status: "ACTIVE",
    created_at: new Date().toISOString(),
  };
  store.waitlist.unshift(sub);
  return sub;
}

export function updateOrderKitchenStatus(
  orderId: string,
  status: KitchenStatus
): Order | undefined {
  const store = getStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) return undefined;
  order.kitchen_status = status;
  return order;
}

export function markCurbsideArrivedByPhone(phone: string): Order | undefined {
  const store = getStore();
  const digits = phone.replace(/\D/g, "").slice(-10);
  const order = store.orders.find(
    (o) =>
      o.customer_phone.replace(/\D/g, "").slice(-10) === digits &&
      o.fulfillment_type !== "ZONE_DELIVERY"
  );
  if (!order) return undefined;
  order.curbside_arrived = true;
  order.curbside_arrived_at = new Date().toISOString();
  return order;
}
