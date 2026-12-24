export type DropStatus =
  | "DRAFT"
  | "WAITLIST"
  | "LIVE"
  | "SOLD_OUT"
  | "CLOSED"
  | "COMPLETED";

export type MenuCategory = "MAIN_BOX" | "ADD_ON" | "DESSERT";

export type VesselType =
  | "VENTED_CLAMSHELL"
  | "KRAFT_24OZ"
  | "SQUARE_BOX"
  | "FOIL_TRAY"
  | "DESSERT_CARTON"
  | "KRAFT_BREAD_BAG"
  | "KRAFT_12OZ_CUP"
  | "DELI_SAUCE_DUO";

/** Strictly AHS AR 31/2006 & Calgary Bylaw 1P2007 compliant — NO residential driveway pickup */
export type FulfillmentType = "KITCHEN_PICKUP" | "ZONE_DELIVERY";

export type PaymentStatus = "PENDING" | "PAID" | "REFUNDED" | "FAILED";

export type KitchenStatus =
  | "QUEUED"
  | "PREPPING"
  | "IN_OVEN"
  | "PACKED"
  | "HANDED_OFF"
  | "DELIVERED";

export type PaymentProviderId =
  | "DEMO_PREVIEW"
  | "HELCIM"
  | "SQUARE"
  | "STRIPE"
  | "INTERAC_ETRANSFER";

export interface MacroProfile {
  protein_grams: number;
  carbs_grams: number;
  fat_grams: number;
  calories: number;
}

export interface MenuItem {
  id: string;
  sku: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  category: MenuCategory;
  base_price: number;
  /** Exact macro-math verified: calories = 4*protein + 4*carbs + 9*fat */
  protein_grams: number;
  calories: number;
  carbs_grams: number;
  fat_grams: number;
  servings_per_box: number;
  vessel_type: VesselType;
  vessel_label: string;
  prep_weights_grams: Record<string, number>;
  reheating_instructions: string;
  serving_style?: string;
  halal_available?: boolean;
  allergens?: string;
  image_url: string;
  is_active: boolean;
  sort_order: number;
  initial_cap: number;
  sold_qty: number;
  protein_choices?: string[];
  protein_choice_macros?: Record<string, MacroProfile>;
}

export interface PickupSlot {
  id: string;
  drop_id: string;
  tier: "KITCHEN_PICKUP";
  wave?: "LUNCH" | "DINNER";
  label: string;
  window_start: string;
  window_end: string;
  max_capacity: number;
  booked_count: number;
  is_hidden: boolean;
}

export interface DropConfig {
  id: string;
  title: string;
  drop_number: number;
  status: DropStatus;
  drop_opens_at: string;
  drop_closes_at: string;
  service_date: string;
  service_date_label: string;
  pickup_location_label: string;
  weekly_box_cap: number;
  max_boxes_per_order?: number;
  max_delivery_stops: number;
  booked_delivery_stops: number;
  free_delivery_threshold: number;
  flat_delivery_fee: number;
  gst_rate: number;
  active_payment_provider: PaymentProviderId;
  coming_soon_enabled?: boolean;
  coming_soon_headline?: string;
  coming_soon_message?: string;
  archived_at?: string;
}

export interface OrderItem {
  menu_item_id: string;
  sku: string;
  name: string;
  quantity: number;
  unit_price: number;
  protein_grams: number;
  protein_choice?: string;
}

export interface Order {
  id: string;
  order_number: string;
  bag_number: string;
  drop_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  fulfillment_type: FulfillmentType;
  pickup_slot_id?: string;
  pickup_slot_label?: string;
  delivery_address?: string;
  postal_code?: string;
  delivery_zone?: "NW" | "NE" | "SW" | "SE" | "CENTRAL";
  payment_status: PaymentStatus;
  payment_provider: PaymentProviderId;
  payment_reference: string;
  kitchen_status: KitchenStatus;
  curbside_arrived?: boolean;
  curbside_arrived_at?: string;
  subtotal: number;
  delivery_fee: number;
  gst_amount: number;
  total_paid: number;
  total_protein_grams: number;
  customer_notes?: string;
  sms_opt_in: boolean;
  items: OrderItem[];
  created_at: string;
}

export interface WaitlistSubscriber {
  id: string;
  first_name?: string;
  phone_e164: string;
  email: string;
  preferred_zone: string;
  vip_number: number;
  status: "ACTIVE" | "UNSUBSCRIBED";
  created_at: string;
  last_notified_at?: string;
}

export interface FeedbackEntry {
  id: string;
  order_number: string;
  customer_name: string;
  rating: number;
  message: string;
  received_at: string;
}

export interface CustomerSummary {
  email: string;
  name: string;
  phone: string;
  totalOrders: number;
  lifetimeValue: number;
  totalProteinGrams: number;
  lastOrderDate: string;
  lastDropId: string;
}

export interface DropStoreSnapshot {
  active_drop_id: string;
  drops: DropConfig[];
  drop: DropConfig;
  menu: MenuItem[];
  slots: PickupSlot[];
  orders: Order[];
  waitlist: WaitlistSubscriber[];
  feedback: FeedbackEntry[];
}
