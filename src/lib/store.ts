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

const initialDrop: DropConfig = {
  id: "drop-01",
  title: "Drop #01 — Winter Hearth Launch",
  drop_number: 1,
  status: "LIVE",
  drop_opens_at: "2026-12-17T19:00:00Z", // Thu 12:00 PM MST
  drop_closes_at: "2026-12-19T03:00:00Z", // Fri 8:00 PM MST
  service_date: "2026-12-19T23:45:00Z", // Sat Dec 19
  service_date_label: "Saturday, Dec 19",
  commissary_address: "Calgary Commercial Commissary • 16 Ave & Centre St N",
  max_delivery_stops: 15,
  booked_delivery_stops: 6,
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
      "350g AAA Alberta Sirloin seared medium-rare over live charcoal, deck-oven rosemary Yukon potato batons, charred broccolini, and bright house chimichurri.",
    category: "MAIN_BOX",
    base_price: 38,
    protein_grams: 95,
    calories: 1180,
    carbs_grams: 68,
    fat_grams: 46,
    servings_per_box: 2,
    vessel_type: "VENTED_CLAMSHELL",
    vessel_label: "Vented Black Clamshell",
    prep_weights_grams: {
      "AAA Alberta Sirloin (g)": 350,
      "Yukon Potato Batons (g)": 280,
      "Charred Broccolini (g)": 140,
      "Chimichurri Cup (2 oz)": 1,
    },
    reheating_instructions:
      "Air fryer or 425°F oven: crisp rosemary frites for 4 min. Warm sliced sirloin gently on residual heat for 90 sec so it stays rosy medium-rare. Spoon chimichurri on top.",
    image_url: "/images/nsm-01-steak-frites.jpg",
    is_active: true,
    sort_order: 1,
    initial_cap: 18,
    sold_qty: 12,
    modifiers: [
      {
        id: "sear_temp",
        label: "Steak Sear Temperature",
        required: true,
        options: [
          { id: "med-rare", label: "Medium-Rare (Chef Recommended)", priceDelta: 0 },
          { id: "medium", label: "Medium", priceDelta: 0 },
        ],
      },
    ],
    recommended_upsell_sku: "NSM-07",
  },
  {
    id: "item-nsm-02",
    sku: "NSM-02",
    name: "No-Stick Kabab Protein Bowl",
    slug: "no-stick-kabab-protein-bowl",
    tagline: "Charred Koobideh, Saffron Joojeh & Tahdig",
    description:
      "360g lean 90/10 sirloin koobideh & saffron-marinated joojeh chicken over steamed basmati crowned with crispy golden saffron tahdig, charred cherry tomatoes, and sumac onions.",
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
      "Ground 90/10 Sirloin Koobideh (g)": 180,
      "Saffron Joojeh Chicken (g)": 180,
      "Saffron Basmati & Tahdig (g)": 260,
    },
    reheating_instructions:
      "Lift the crispy tahdig wedge aside before warming the bowl (covered) for 2 min, then set the crisp tahdig back on top with sumac and fresh lemon.",
    image_url: "/images/nsm-02-kabab-bowl.jpg",
    is_active: true,
    sort_order: 2,
    initial_cap: 22,
    sold_qty: 15,
    modifiers: [
      {
        id: "protein_split",
        label: "Skewer Mix",
        required: true,
        options: [
          { id: "combo", label: "50/50 Koobideh & Saffron Joojeh", priceDelta: 0 },
          { id: "all-koobideh", label: "All Lean Sirloin Koobideh", priceDelta: 0 },
          { id: "all-joojeh", label: "All Saffron Joojeh Chicken", priceDelta: 0 },
        ],
      },
    ],
    recommended_upsell_sku: "NSM-08",
  },
  {
    id: "item-nsm-03",
    sku: "NSM-03",
    name: "Sourdough Square Pan Pie",
    slug: "sourdough-square-pan-pie",
    tagline: "48-Hr Fermented Crust & Whipped Ricotta",
    description:
      '10"×14" blistered 48-hour sourdough pan crust with caramelized frico edges, 250g char-grilled steak & chicken, high-protein whipped ricotta dollops, San Marzano sauce, and chili honey.',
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
      "Par-Baked 10x14 Sourdough Pan": 1,
      "Char-Grilled Meat Topping (g)": 250,
      "Whipped High-Protein Ricotta (g)": 120,
    },
    reheating_instructions:
      "Slide squares directly onto a 450°F oven rack (or cast-iron skillet) for 4–5 minutes until the bottom crust snaps crisp and the edges sizzle.",
    image_url: "/images/nsm-03-sourdough-pie.jpg",
    is_active: true,
    sort_order: 3,
    initial_cap: 16,
    sold_qty: 12,
    modifiers: [
      {
        id: "spice_level",
        label: "Chili-Honey Finish",
        required: true,
        options: [
          { id: "classic", label: "Warm Chili-Honey Drizzle", priceDelta: 0 },
          { id: "extra-hot", label: "Extra Calabrian Chili Heat", priceDelta: 0 },
          { id: "no-heat", label: "No Chili (Herb Olive Oil)", priceDelta: 0 },
        ],
      },
    ],
    recommended_upsell_sku: "NSM-06",
  },
  {
    id: "item-nsm-04",
    sku: "NSM-04",
    name: "Al Forno Protein Pasta Tray",
    slug: "al-forno-protein-pasta-tray",
    tagline: "2.2 lb Deck-Baked High-Protein Rigatoni",
    description:
      "2.2 lb high-protein rigatoni baked in roasted tomato-cottage-ricotta cream, loaded with 280g charred chicken & lean beef, fresh basil, and blistered golden mozzarella.",
    category: "MAIN_BOX",
    base_price: 34,
    protein_grams: 110,
    calories: 1320,
    carbs_grams: 112,
    fat_grams: 38,
    servings_per_box: 2,
    vessel_type: "FOIL_TRAY",
    vessel_label: "Foil Pan + Kraft Sleeve",
    prep_weights_grams: {
      "Foil Pasta Tray (2.2 lb)": 1,
      "Charred Chicken & Beef (g)": 280,
      "Whipped Ricotta-Tomato Base (g)": 300,
    },
    reheating_instructions:
      "Remove kraft sleeve. Bake directly in the foil pan at 400°F for 10–12 minutes (lid off for the last 3 minutes) until bubbling at the edges.",
    image_url: "/images/nsm-04-pasta-tray.jpg",
    is_active: true,
    sort_order: 4,
    initial_cap: 16,
    sold_qty: 9,
    modifiers: [
      {
        id: "pasta_protein",
        label: "Protein Selection",
        required: true,
        options: [
          { id: "mixed", label: "Charred Chicken & Lean Beef", priceDelta: 0 },
          { id: "chicken-only", label: "All Charred Chicken", priceDelta: 0 },
        ],
      },
    ],
    recommended_upsell_sku: "NSM-07",
  },
  {
    id: "item-nsm-05",
    sku: "NSM-05",
    name: "Lean Philly Roast Beef Melt",
    slug: "lean-philly-roast-beef-melt",
    tagline: '12" Twin-Cut Artisan Sourdough Loaf',
    description:
      '12" crusty twin-cut sourdough loaf stacked with 320g thinly shaved lean eye-of-round roast beef, jammy caramelized onions, melted aged provolone, and warm rosemary jus.',
    category: "MAIN_BOX",
    base_price: 28,
    protein_grams: 95,
    calories: 1040,
    carbs_grams: 78,
    fat_grams: 32,
    servings_per_box: 2,
    vessel_type: "VENTED_CLAMSHELL",
    vessel_label: "Vented Black Clamshell",
    prep_weights_grams: {
      "Shaved Eye-of-Round Roast Beef (g)": 320,
      '12" Sourdough Sub Loaf': 1,
      "Rosemary Jus Cup (2 oz)": 1,
    },
    reheating_instructions:
      "Toast halves open-faced or wrapped loosely in foil at 400°F for 5 minutes until crust is crisp and provolone melts. Dip into warmed rosemary jus.",
    image_url: "/images/nsm-05-philly-melt.jpg",
    is_active: true,
    sort_order: 5,
    initial_cap: 15,
    sold_qty: 9,
    recommended_upsell_sku: "NSM-08",
  },
  {
    id: "item-nsm-06",
    sku: "NSM-06",
    name: "Greek-Yogurt Tiramisu Tray",
    slug: "greek-yogurt-tiramisu-tray",
    tagline: "Skyr-Mascarpone Espresso Cream",
    description:
      "Two generous artisanal squares layered with whipped Icelandic Skyr-mascarpone cream, dark espresso-soaked savoiardi, and Dutch-process cocoa. Clean indulgence.",
    category: "DESSERT",
    base_price: 14,
    protein_grams: 24,
    calories: 480,
    carbs_grams: 46,
    fat_grams: 18,
    servings_per_box: 2,
    vessel_type: "DESSERT_CARTON",
    vessel_label: "Square Dessert Carton",
    prep_weights_grams: {
      "Tiramisu Square (2-pack)": 1,
    },
    reheating_instructions:
      "Serve chilled straight from the fridge. Best enjoyed within 48 hours of Saturday handoff.",
    image_url: "/images/nsm-06-tiramisu.jpg",
    is_active: true,
    sort_order: 6,
    initial_cap: 20,
    sold_qty: 11,
  },
  {
    id: "item-nsm-07",
    sku: "NSM-07",
    name: "Mama’s Sourdough Twin-Pack",
    slug: "mamas-sourdough-twin-pack",
    tagline: "2 Hearth-Baked Artisan Flatbread Loaves",
    description:
      "Two naturally leavened, blistered hearth flatbread loaves brushed with cold-pressed olive oil and flaky Maldon sea salt. Built for tearing and dipping.",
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
      "Hearth Sourdough Flatbread": 2,
    },
    reheating_instructions:
      "Mist lightly with water and warm directly on a 425°F oven rack for 3 minutes for a crackling hearth crust.",
    image_url: "/images/nsm-07-sourdough-twin.jpg",
    is_active: true,
    sort_order: 7,
    initial_cap: 30,
    sold_qty: 16,
  },
  {
    id: "item-nsm-08",
    sku: "NSM-08",
    name: "Extra 200g Grilled Protein Cup",
    slug: "extra-200g-grilled-protein-cup",
    tagline: "AAA Sirloin Cubes or Saffron Joojeh",
    description:
      "A clean 200g side cup of live-fire AAA Alberta sirloin cubes or saffron-marinated joojeh chicken to push any box past 150g total protein.",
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
      "Warm gently in a hot skillet for 60 seconds with a splash of broth or chimichurri.",
    image_url: "/images/nsm-08-protein-cup.jpg",
    is_active: true,
    sort_order: 8,
    initial_cap: 25,
    sold_qty: 13,
    modifiers: [
      {
        id: "cup_protein",
        label: "Choose Protein",
        required: true,
        options: [
          { id: "sirloin", label: "AAA Alberta Sirloin Cubes", priceDelta: 0 },
          { id: "joojeh", label: "Saffron Joojeh Chicken", priceDelta: 0 },
        ],
      },
    ],
  },
];

const initialSlots: PickupSlot[] = [
  {
    id: "slot-445",
    drop_id: "drop-01",
    tier: "COMMISSARY_CURBSIDE",
    label: "4:45 PM – 5:00 PM",
    window_start: "16:45",
    window_end: "17:00",
    max_capacity: 8,
    booked_count: 5,
    is_hidden: false,
  },
  {
    id: "slot-500",
    drop_id: "drop-01",
    tier: "COMMISSARY_CURBSIDE",
    label: "5:00 PM – 5:15 PM",
    window_start: "17:00",
    window_end: "17:15",
    max_capacity: 10,
    booked_count: 7,
    is_hidden: false,
  },
  {
    id: "slot-515",
    drop_id: "drop-01",
    tier: "COMMISSARY_CURBSIDE",
    label: "5:15 PM – 5:30 PM",
    window_start: "17:15",
    window_end: "17:30",
    max_capacity: 10,
    booked_count: 4,
    is_hidden: false,
  },
  {
    id: "slot-530",
    drop_id: "drop-01",
    tier: "COMMISSARY_CURBSIDE",
    label: "5:30 PM – 5:45 PM",
    window_start: "17:30",
    window_end: "17:45",
    max_capacity: 8,
    booked_count: 3,
    is_hidden: false,
  },
  {
    id: "slot-vip-nw",
    drop_id: "drop-01",
    tier: "VIP_NW_EXPRESS",
    label: "5:00 PM – 5:45 PM (NW Express)",
    window_start: "17:00",
    window_end: "17:45",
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
    fulfillment_type: "COMMISSARY_PICKUP",
    pickup_slot_id: "slot-445",
    pickup_slot_label: "4:45 PM – 5:00 PM",
    payment_status: "PAID",
    payment_provider: "DEMO_PREVIEW",
    payment_reference: "PAY-NSM-1041",
    kitchen_status: "PACKED",
    curbside_arrived: true,
    curbside_arrived_at: "2026-12-19T23:46:00Z",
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
        selected_modifiers: { "Steak Sear Temperature": "Medium-Rare (Chef Recommended)" },
      },
      {
        menu_item_id: "item-nsm-03",
        sku: "NSM-03",
        name: "Sourdough Square Pan Pie",
        quantity: 1,
        unit_price: 39,
        protein_grams: 115,
        selected_modifiers: { "Chili-Honey Finish": "Warm Chili-Honey Drizzle" },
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
    payment_provider: "DEMO_PREVIEW",
    payment_reference: "PAY-NSM-1042",
    kitchen_status: "IN_OVEN",
    subtotal: 80,
    delivery_fee: 0,
    gst_amount: 4.0,
    total_paid: 84.0,
    total_protein_grams: 239,
    sms_opt_in: true,
    items: [
      {
        menu_item_id: "item-nsm-02",
        sku: "NSM-02",
        name: "No-Stick Kabab Protein Bowl",
        quantity: 1,
        unit_price: 31,
        protein_grams: 105,
        selected_modifiers: { "Skewer Mix": "50/50 Koobideh & Saffron Joojeh" },
      },
      {
        menu_item_id: "item-nsm-04",
        sku: "NSM-04",
        name: "Al Forno Protein Pasta Tray",
        quantity: 1,
        unit_price: 34,
        protein_grams: 110,
        selected_modifiers: { "Protein Selection": "Charred Chicken & Lean Beef" },
      },
      {
        menu_item_id: "item-nsm-06",
        sku: "NSM-06",
        name: "Greek-Yogurt Tiramisu Tray",
        quantity: 1,
        unit_price: 14,
        protein_grams: 24,
        selected_modifiers: {},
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
    pickup_slot_label: "5:00 PM – 5:45 PM (NW Express)",
    payment_status: "PAID",
    payment_provider: "DEMO_PREVIEW",
    payment_reference: "PAY-NSM-1043",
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
        selected_modifiers: { "Steak Sear Temperature": "Medium-Rare (Chef Recommended)" },
      },
      {
        menu_item_id: "item-nsm-08",
        sku: "NSM-08",
        name: "Extra 200g Grilled Protein Cup",
        quantity: 1,
        unit_price: 15,
        protein_grams: 55,
        selected_modifiers: { "Choose Protein": "AAA Alberta Sirloin Cubes" },
      },
      {
        menu_item_id: "item-nsm-07",
        sku: "NSM-07",
        name: "Mama’s Sourdough Twin-Pack",
        quantity: 1,
        unit_price: 8,
        protein_grams: 18,
        selected_modifiers: {},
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
    payment_provider: "DEMO_PREVIEW",
    payment_reference: "PAY-NSM-1044",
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
        selected_modifiers: {},
      },
      {
        menu_item_id: "item-nsm-03",
        sku: "NSM-03",
        name: "Sourdough Square Pan Pie",
        quantity: 1,
        unit_price: 39,
        protein_grams: 115,
        selected_modifiers: { "Chili-Honey Finish": "Extra Calabrian Chili Heat" },
      },
    ],
    created_at: "2026-12-17T19:21:09Z",
  },
];

const initialWaitlist: WaitlistSubscriber[] = [
  {
    id: "wl-1",
    phone_e164: "+14035550111",
    email: "maya.t@calgary.ca",
    preferred_zone: "NW",
    status: "ACTIVE",
    created_at: "2026-12-10T18:10:00Z",
    last_notified_at: "2026-12-17T19:00:00Z",
  },
  {
    id: "wl-2",
    phone_e164: "+14035550122",
    email: "liam.g@example.ca",
    preferred_zone: "CENTRAL",
    status: "ACTIVE",
    created_at: "2026-12-11T21:45:00Z",
    last_notified_at: "2026-12-17T19:00:00Z",
  },
  {
    id: "wl-3",
    phone_e164: "+14035550133",
    email: "farah.n@example.ca",
    preferred_zone: "SW",
    status: "ACTIVE",
    created_at: "2026-12-12T04:12:00Z",
    last_notified_at: "2026-12-17T19:00:00Z",
  },
];

const initialFeedback: FeedbackEntry[] = [
  {
    id: "fb-1",
    order_number: "NSM-1019",
    customer_name: "Darius K.",
    rating: 5,
    message: "5 — Steak frites stayed crisp and medium-rare. Bring back the saffron tahdig every week!",
    received_at: "2026-12-13T18:04:00Z",
  },
  {
    id: "fb-2",
    order_number: "NSM-1024",
    customer_name: "Hannah M.",
    rating: 5,
    message: "5 — Easily fed both of us after our Saturday run. Tiramisu macros are unreal.",
    received_at: "2026-12-13T18:19:00Z",
  },
];

declare global {
  // eslint-disable-next-line no-var
  var __NASIMS_STORE__: DropStoreSnapshot | undefined;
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
  if (!globalThis.__NASIMS_STORE__) {
    globalThis.__NASIMS_STORE__ = createInitialStore();
  }
  return globalThis.__NASIMS_STORE__;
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
        "Zone-batched delivery currently serves Calgary T2 & T3 postal codes. Choose Commissary Curbside Pickup for free!",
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
    selected_modifiers?: Record<string, string>;
  }[];
}

/**
 * Atomic-style reservation guard matching the Postgres `reserve_drop_order` RPC.
 */
export function reserveAndCreateOrder(input: CreateOrderInput): {
  ok: boolean;
  order?: Order;
  error?: string;
} {
  const store = getStore();

  if (store.drop.status !== "LIVE") {
    return {
      ok: false,
      error: "This drop is not currently open for orders. Join the Thursday VIP Drop List.",
    };
  }

  if (!input.items.length) {
    return { ok: false, error: "Your box is empty." };
  }

  // 1. Validate inventory for every SKU before mutating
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
      selected_modifiers: req.selected_modifiers ?? {},
    });
  }

  // 2. Validate fulfillment guardrails
  let slot: PickupSlot | undefined;
  let deliveryFee = 0;
  let deliveryZone: "NW" | "NE" | "SW" | "SE" | "CENTRAL" | undefined;
  let normalizedPostal: string | undefined;

  if (input.fulfillment_type === "ZONE_DELIVERY") {
    if (store.drop.booked_delivery_stops >= store.drop.max_delivery_stops) {
      return {
        ok: false,
        error: "All 15 Saturday delivery route stops are claimed. Switch to free Commissary Curbside Pickup!",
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
      return { ok: false, error: "Please select a valid Saturday pickup window." };
    }
    if (slot.booked_count >= slot.max_capacity) {
      return {
        ok: false,
        error:
          slot.tier === "VIP_NW_EXPRESS"
            ? "NW Calgary VIP Express (5 cars/day bylaw cap) is full. Please choose Commissary Curbside."
            : `Slot ${slot.label} just filled up. Please choose another 15-minute window.`,
      };
    }
  }

  // 3. Commit decrements atomically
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
    payment_reference: `PAY-NSM-${nextNumber}`,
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

  // Auto-flip to SOLD_OUT if all main boxes are sold out
  const remainingMains = store.menu
    .filter((m) => m.category === "MAIN_BOX" && m.is_active)
    .reduce((acc, m) => acc + Math.max(0, m.initial_cap - m.sold_qty), 0);
  if (remainingMains === 0) {
    store.drop.status = "SOLD_OUT";
  }

  return { ok: true, order };
}

export function addWaitlistSubscriber(input: {
  phone_e164: string;
  email: string;
  preferred_zone?: string;
}): WaitlistSubscriber {
  const store = getStore();
  const existing = store.waitlist.find(
    (w) =>
      w.email.toLowerCase() === input.email.toLowerCase() ||
      w.phone_e164 === input.phone_e164
  );
  if (existing) {
    existing.status = "ACTIVE";
    return existing;
  }
  const sub: WaitlistSubscriber = {
    id: `wl-${Date.now()}`,
    phone_e164: input.phone_e164.trim(),
    email: input.email.trim(),
    preferred_zone: input.preferred_zone || "NW",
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
