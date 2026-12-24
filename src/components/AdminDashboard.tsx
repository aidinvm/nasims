"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Archive,
  ArrowLeft,
  Calculator,
  Calendar,
  CheckCircle2,
  ChefHat,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Navigation,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  CustomerSummary,
  DropConfig,
  DropStatus,
  FeedbackEntry,
  FulfillmentType,
  KitchenStatus,
  MenuCategory,
  MenuItem,
  Order,
  PaymentStatus,
  PickupSlot,
} from "@/lib/types";
import { getEffectiveStoreState } from "@/lib/dropWindow";
import {
  calculateExactCalories,
  computeMacroAnalytics,
  computeRecipeMacros,
  RecipeLineInput,
  USDA_INGREDIENT_DB,
} from "@/lib/nutrition";

interface PeriodStat {
  orderCount: number;
  paidCount: number;
  revenue: number;
  aov: number;
  proteinKg: number;
}

interface AdminSnapshot {
  storageMode: "VERCEL_BLOB_PRIVATE" | "LOCAL_FILE";
  emailConfigured: boolean;
  squareConfigured?: boolean;
  vipAccessUrl?: string;
  active_drop_id: string;
  drops: DropConfig[];
  drop: DropConfig;
  menu: MenuItem[];
  slots: PickupSlot[];
  orders: Order[];
  waitlist: {
    id: string;
    first_name?: string;
    phone_e164: string;
    email: string;
    preferred_zone: string;
    vip_number: number;
    status: string;
    created_at: string;
    last_notified_at?: string;
  }[];
  feedback: FeedbackEntry[];
  customers: CustomerSummary[];
  periodStats: Record<string, PeriodStat>;
  telemetry: {
    grossRevenue: number;
    aov: number;
    aovTarget: number;
    paidOrderCount: number;
    totalOrderCount: number;
    totalProteinKg: number;
    remainingMainBoxes: number;
    weeklyBoxCap?: number;
    totalMainSold?: number;
    sumMainSkuCaps?: number;
    effectiveTotalCap?: number;
  };
}

type AdminTab = "overview" | "calendar" | "orders" | "menu" | "kitchen" | "customers";

const KITCHEN_STATUSES: KitchenStatus[] = [
  "QUEUED",
  "PREPPING",
  "IN_OVEN",
  "PACKED",
  "HANDED_OFF",
  "DELIVERED",
];

const PAYMENT_STATUSES: PaymentStatus[] = ["PAID", "PENDING", "REFUNDED", "FAILED"];

const IMAGE_PRESETS = [
  { label: "Kabab Bowl (Real)", url: "/images/nsm-01-kabab-bowl-real.jpg" },
  { label: "Square Pizza (Real)", url: "/images/nsm-02-square-pizza-real.jpg" },
  { label: "Baked Rigatoni (Real)", url: "/images/nsm-03-baked-rigatoni-real.jpg" },
  { label: "Tiramisu Scoop (Real)", url: "/images/nsm-04-tiramisu-real.jpg" },
  { label: "Fantasy Bread Tear (Real)", url: "/images/nsm-05-flatbread-tear-real.jpg" },
  { label: "Protein Cup (Real)", url: "/images/nsm-06-protein-cup-real.jpg" },
  { label: "Sauce Duo (Real)", url: "/images/nsm-07-sauce-duo-real.jpg" },
];

/** Converts ISO UTC string -> YYYY-MM-DDTHH:mm for <input type="datetime-local"> */
function toDatetimeLocal(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
}

function fromDatetimeLocal(val: string): string {
  if (!val) return new Date().toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function formatReadableDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-CA", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Edmonton",
  });
}

function nextSaturdayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Saturday";
  return d.toLocaleDateString("en-CA", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "America/Edmonton",
  });
}

export function AdminDashboard() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("ACTIVE");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Calendar / Drop form state
  const [showNewDropForm, setShowNewDropForm] = useState(false);
  const [editingDrop, setEditingDrop] = useState<DropConfig | null>(null);
  const [newDropTitle, setNewDropTitle] = useState("");
  const [newDropOpens, setNewDropOpens] = useState("");
  const [newDropCloses, setNewDropCloses] = useState("");
  const [newDropService, setNewDropService] = useState("");
  const [newDropBoxCap, setNewDropBoxCap] = useState(60);
  const [newDropDelCap, setNewDropDelCap] = useState(15);
  const [newDropStatus, setNewDropStatus] = useState<DropStatus>("WAITLIST");
  const [newDropMakeActive, setNewDropMakeActive] = useState(false);
  const [quickBoxCap, setQuickBoxCap] = useState<number>(60);
  const [quickPickupLocation, setQuickPickupLocation] = useState<string>("");

  // Pickup Slot add form
  const [newSlotLabel, setNewSlotLabel] = useState("");
  const [newSlotWave, setNewSlotWave] = useState<"LUNCH" | "DINNER">("LUNCH");
  const [newSlotCap, setNewSlotCap] = useState(15);

  // Orders filters & forms
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [newOrdName, setNewOrdName] = useState("");
  const [newOrdPhone, setNewOrdPhone] = useState("");
  const [newOrdEmail, setNewOrdEmail] = useState("");
  const [newOrdFulfillment, setNewOrdFulfillment] = useState<FulfillmentType>("KITCHEN_PICKUP");
  const [newOrdSlotId, setNewOrdSlotId] = useState("");
  const [newOrdAddress, setNewOrdAddress] = useState("");
  const [newOrdPostal, setNewOrdPostal] = useState("");
  const [newOrdPayStatus, setNewOrdPayStatus] = useState<PaymentStatus>("PAID");
  const [newOrdNotes, setNewOrdNotes] = useState("");
  const [newOrdSku, setNewOrdSku] = useState("NSM-01");
  const [newOrdQty, setNewOrdQty] = useState(1);
  const [newOrdProtein, setNewOrdProtein] = useState("");

  // Menu form
  const [menuFormOpen, setMenuFormOpen] = useState(false);
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [mSku, setMSku] = useState("");
  const [mName, setMName] = useState("");
  const [mTagline, setMTagline] = useState("");
  const [mCategory, setMCategory] = useState<MenuCategory>("MAIN_BOX");
  const [mPrice, setMPrice] = useState(35);
  const [mCap, setMCap] = useState(12);
  const [mSold, setMSold] = useState(0);
  const [mProtein, setMProtein] = useState(95);
  const [mCarbs, setMCarbs] = useState(65);
  const [mFat, setMFat] = useState(35);
  const [mCalories, setMCalories] = useState(955);
  const [mAutoCalcCal, setMAutoCalcCal] = useState(true);
  const [showRecipeCalc, setShowRecipeCalc] = useState(false);
  const [recipeLines, setRecipeLines] = useState<RecipeLineInput[]>([
    { ingredientId: "sirloin", grams: 100, basis: "COOKED" },
    { ingredientId: "chicken_breast", grams: 100, basis: "COOKED" },
    { ingredientId: "cremini_mushrooms", grams: 75, basis: "COOKED" },
    { ingredientId: "olive_oil", grams: 4, basis: "COOKED" },
  ]);
  const [mServings, setMServings] = useState(2);
  const [mVessel, setMVessel] = useState("Vented Heat-Retaining Box");
  const [mImage, setMImage] = useState("/images/nsm-01-kabab-bowl-real.jpg");
  const [mDesc, setMDesc] = useState("");
  const [mReheat, setMReheat] = useState("");
  const [mServingStyle, setMServingStyle] = useState("Served Hot • Ready to Eat");
  const [mHalalAvailable, setMHalalAvailable] = useState(false);
  const [mAllergens, setMAllergens] = useState("");
  const [mActive, setMActive] = useState(true);
  const [mProteinChoices, setMProteinChoices] = useState(false);

  // Waitlist add form & VIP Email Blast composer
  const [newWlName, setNewWlName] = useState("");
  const [newWlPhone, setNewWlPhone] = useState("");
  const [newWlEmail, setNewWlEmail] = useState("");
  const [newWlZone, setNewWlZone] = useState("NW");
  const [blastMode, setBlastMode] = useState<"MENU_PREVIEW" | "VIP_EARLY_ACCESS" | "CUSTOM">(
    "MENU_PREVIEW"
  );
  const [blastSubject, setBlastSubject] = useState("");
  const [blastMessage, setBlastMessage] = useState("");
  const [vipUrlCopied, setVipUrlCopied] = useState(false);

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 4000);
  };

  const loadSnapshot = useCallback(async () => {
    const res = await fetch("/api/admin", { cache: "no-store" });
    if (res.status === 401) {
      window.location.reload();
      return;
    }
    if (res.ok) {
      const snap = (await res.json()) as AdminSnapshot;
      setData(snap);
      setQuickBoxCap(snap.drop.weekly_box_cap || 60);
      setQuickPickupLocation(snap.drop.pickup_location_label || "");
      setNewOrdSlotId((prev) => {
        if (prev && snap.slots.some((sl) => sl.id === prev)) return prev;
        const s = snap.slots.find((sl) => sl.drop_id === snap.active_drop_id) || snap.slots[0];
        return s ? s.id : "";
      });
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  async function runAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.status === 401) {
        window.location.reload();
        return false;
      }
      if (!res.ok) {
        showToast(json.error || "Action failed.", "err");
        return false;
      }
      setData(json);
      if (json?.drop?.weekly_box_cap) {
        setQuickBoxCap(json.drop.weekly_box_cap);
      }
      if (json?.drop?.pickup_location_label) {
        setQuickPickupLocation(json.drop.pickup_location_label);
      }
      showToast(successMsg, "ok");
      return true;
    } catch {
      showToast("Network error — please try again.", "err");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  const resolvedPeriodId = useMemo(() => {
    if (!data) return "";
    if (selectedPeriodId === "ACTIVE") return data.active_drop_id;
    return selectedPeriodId; // either a specific drop.id or "ALL"
  }, [data, selectedPeriodId]);

  const currentDropObj = useMemo(() => {
    if (!data) return null;
    if (resolvedPeriodId === "ALL") return data.drop;
    return data.drops.find((d) => d.id === resolvedPeriodId) || data.drop;
  }, [data, resolvedPeriodId]);

  const scopedOrders = useMemo(() => {
    if (!data) return [];
    if (resolvedPeriodId === "ALL") return data.orders;
    return data.orders.filter((o) => o.drop_id === resolvedPeriodId);
  }, [data, resolvedPeriodId]);

  const scopedSlots = useMemo(() => {
    if (!data || !currentDropObj) return [];
    return data.slots.filter((s) => s.drop_id === currentDropObj.id);
  }, [data, currentDropObj]);

  const scopedTelemetry = useMemo(() => {
    const paid = scopedOrders.filter((o) => o.payment_status === "PAID");
    const rev = Number(paid.reduce((s, o) => s + o.total_paid, 0).toFixed(2));
    return {
      revenue: rev,
      paidCount: paid.length,
      totalCount: scopedOrders.length,
      aov: paid.length > 0 ? Number((rev / paid.length).toFixed(2)) : 0,
      proteinKg: Number(
        (paid.reduce((s, o) => s + o.total_protein_grams, 0) / 1000).toFixed(2)
      ),
    };
  }, [scopedOrders]);

  // Scoped Kitchen Prep & Packaging for whichever period is selected!
  const { scopedPrepTotals, scopedPackagingCounts } = useMemo(() => {
    const prep: Record<string, number> = {};
    const pack: Record<string, number> = {};
    if (!data) return { scopedPrepTotals: prep, scopedPackagingCounts: pack };
    for (const order of scopedOrders.filter((o) => o.payment_status === "PAID")) {
      for (const item of order.items) {
        const sku = data.menu.find((m) => m.sku === item.sku);
        if (!sku) continue;
        pack[sku.vessel_label] = (pack[sku.vessel_label] || 0) + item.quantity;
        for (const [ing, wt] of Object.entries(sku.prep_weights_grams)) {
          const key = item.protein_choice ? `${ing} [${item.protein_choice}]` : ing;
          prep[key] = (prep[key] || 0) + wt * item.quantity;
        }
      }
    }
    return { scopedPrepTotals: prep, scopedPackagingCounts: pack };
  }, [data, scopedOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return scopedOrders.filter((o) => {
      if (orderStatusFilter !== "ALL" && o.payment_status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q) ||
        o.customer_email.toLowerCase().includes(q)
      );
    });
  }, [scopedOrders, orderSearch, orderStatusFilter]);

  const deliveryOrders = useMemo(() => {
    const zoneOrder: Record<string, number> = { NW: 1, NE: 2, CENTRAL: 3, SW: 4, SE: 5 };
    return scopedOrders
      .filter((o) => o.fulfillment_type === "ZONE_DELIVERY" && o.payment_status === "PAID")
      .sort(
        (a, b) =>
          (zoneOrder[a.delivery_zone || "CENTRAL"] || 9) -
          (zoneOrder[b.delivery_zone || "CENTRAL"] || 9)
      );
  }, [scopedOrders]);

  const curbsideOrders = useMemo(
    () =>
      scopedOrders.filter(
        (o) => o.fulfillment_type !== "ZONE_DELIVERY" && o.payment_status === "PAID"
      ),
    [scopedOrders]
  );

  const googleMapsRouteUrl = useMemo(() => {
    if (!deliveryOrders.length) return "#";
    const origin = encodeURIComponent(
      `${currentDropObj?.pickup_location_label || "16 Ave NW & Centre St N"}, Calgary, AB`
    );
    const stops = deliveryOrders
      .map((o) => encodeURIComponent(`${o.delivery_address}, Calgary, AB`))
      .join("/");
    return `https://www.google.com/maps/dir/${origin}/${stops}`;
  }, [deliveryOrders, currentDropObj]);

  const liveMacroAnalytics = useMemo(
    () =>
      computeMacroAnalytics({
        protein: mProtein,
        carbs: mCarbs,
        fat: mFat,
        calories: mAutoCalcCal ? calculateExactCalories(mProtein, mCarbs, mFat) : mCalories,
        servings: mServings,
        price: mPrice,
      }),
    [mProtein, mCarbs, mFat, mCalories, mAutoCalcCal, mServings, mPrice]
  );

  const liveRecipeSummary = useMemo(
    () => computeRecipeMacros(recipeLines),
    [recipeLines]
  );

  function openNewDropModal() {
    if (!data) return;
    const latest = data.drops[0] || data.drop;
    const baseOpen = new Date(latest.drop_opens_at).getTime() + 7 * 86400000;
    const baseClose = new Date(latest.drop_closes_at).getTime() + 7 * 86400000;
    const baseService = new Date(latest.service_date).getTime() + 7 * 86400000;
    const nextNum = data.drops.reduce((m, d) => Math.max(m, d.drop_number || 0), 0) + 1;

    setNewDropTitle(`Batch #${String(nextNum).padStart(2, "0")} — Saturday Afternoon Drop`);
    setNewDropOpens(toDatetimeLocal(new Date(baseOpen).toISOString()));
    setNewDropCloses(toDatetimeLocal(new Date(baseClose).toISOString()));
    setNewDropService(toDatetimeLocal(new Date(baseService).toISOString()));
    setNewDropBoxCap(60);
    setNewDropDelCap(15);
    setNewDropStatus("WAITLIST");
    setNewDropMakeActive(false);
    setShowNewDropForm(true);
  }

  async function handleCreateDropSubmit(e: React.FormEvent) {
    e.preventDefault();
    const serviceIso = fromDatetimeLocal(newDropService);
    const ok = await runAction(
      {
        action: "CREATE_DROP_PERIOD",
        drop: {
          title: newDropTitle,
          status: newDropStatus,
          drop_opens_at: fromDatetimeLocal(newDropOpens),
          drop_closes_at: fromDatetimeLocal(newDropCloses),
          service_date: serviceIso,
          service_date_label: nextSaturdayLabel(serviceIso),
          weekly_box_cap: Number(newDropBoxCap),
          max_delivery_stops: Number(newDropDelCap),
          make_active: newDropMakeActive,
        },
      },
      `Scheduled "${newDropTitle}" on your calendar!`
    );
    if (ok) setShowNewDropForm(false);
  }

  async function handleEditDropSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDrop) return;
    const ok = await runAction(
      { action: "UPDATE_DROP_PERIOD", drop: editingDrop },
      `Updated calendar & settings for ${editingDrop.title}`
    );
    if (ok) setEditingDrop(null);
  }

  function openNewMenuForm() {
    const nextIdx = (data?.menu.length || 0) + 1;
    setEditingMenuId(null);
    setMSku(`NSM-${String(nextIdx).padStart(2, "0")}`);
    setMName("");
    setMTagline("");
    setMCategory("MAIN_BOX");
    setMPrice(35);
    setMCap(12);
    setMSold(0);
    setMProtein(95);
    setMCarbs(65);
    setMFat(35);
    setMCalories(calculateExactCalories(95, 65, 35));
    setMAutoCalcCal(true);
    setShowRecipeCalc(false);
    setMServings(2);
    setMVessel("Vented Heat-Retaining Box");
    setMImage("/images/nsm-01-kabab-bowl-real.jpg");
    setMDesc("");
    setMReheat("Warm gently in a 400°F oven for 4–5 minutes.");
    setMServingStyle("Served Hot • Ready to Eat");
    setMHalalAvailable(false);
    setMAllergens("");
    setMActive(true);
    setMProteinChoices(false);
    setMenuFormOpen(true);
  }

  function openEditMenuForm(item: MenuItem) {
    setEditingMenuId(item.id);
    setMSku(item.sku);
    setMName(item.name);
    setMTagline(item.tagline);
    setMCategory(item.category);
    setMPrice(item.base_price);
    setMCap(item.initial_cap);
    setMSold(item.sold_qty);
    setMProtein(item.protein_grams);
    setMCarbs(item.carbs_grams);
    setMFat(item.fat_grams);
    setMCalories(item.calories);
    setMAutoCalcCal(
      item.calories === calculateExactCalories(item.protein_grams, item.carbs_grams, item.fat_grams)
    );
    setShowRecipeCalc(false);
    setMServings(item.servings_per_box);
    setMVessel(item.vessel_label);
    setMImage(item.image_url);
    setMDesc(item.description);
    setMReheat(item.reheating_instructions);
    setMServingStyle(item.serving_style || "Served Hot • Ready to Eat");
    setMHalalAvailable(Boolean(item.halal_available));
    setMAllergens(item.allergens || "");
    setMActive(item.is_active);
    setMProteinChoices(Boolean(item.protein_choices?.length));
    setMenuFormOpen(true);
  }

  async function handleMenuFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await runAction(
      {
        action: editingMenuId ? "UPDATE_MENU_ITEM" : "CREATE_MENU_ITEM",
        item: {
          id: editingMenuId || undefined,
          sku: mSku,
          name: mName,
          tagline: mTagline,
          category: mCategory,
          base_price: Number(mPrice),
          initial_cap: Number(mCap),
          sold_qty: Number(mSold),
          protein_grams: Math.round(Number(mProtein)),
          carbs_grams: Math.round(Number(mCarbs)),
          fat_grams: Math.round(Number(mFat)),
          calories: mAutoCalcCal
            ? calculateExactCalories(
                Math.round(Number(mProtein)),
                Math.round(Number(mCarbs)),
                Math.round(Number(mFat))
              )
            : Math.round(Number(mCalories)),
          auto_calc_calories: mAutoCalcCal,
          servings_per_box: Number(mServings),
          vessel_label: mVessel,
          image_url: mImage,
          description: mDesc,
          reheating_instructions: mReheat,
          serving_style: mServingStyle,
          halal_available: mHalalAvailable,
          allergens: mAllergens,
          is_active: mActive,
          enable_protein_choices: mProteinChoices,
        },
      },
      editingMenuId ? `Saved changes to ${mName}` : `Added "${mName}" to menu`
    );
    if (ok) setMenuFormOpen(false);
  }

  async function handleManualOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await runAction(
      {
        action: "CREATE_MANUAL_ORDER",
        order: {
          customer_name: newOrdName,
          customer_phone: newOrdPhone,
          customer_email: newOrdEmail || "vmnasims@gmail.com",
          fulfillment_type: newOrdFulfillment,
          pickup_slot_id: newOrdFulfillment !== "ZONE_DELIVERY" ? newOrdSlotId : undefined,
          delivery_address: newOrdFulfillment === "ZONE_DELIVERY" ? newOrdAddress : undefined,
          postal_code: newOrdFulfillment === "ZONE_DELIVERY" ? newOrdPostal : undefined,
          payment_status: newOrdPayStatus,
          customer_notes: newOrdNotes,
          items: [
            {
              sku: newOrdSku,
              quantity: Math.max(1, Number(newOrdQty)),
              protein_choice: newOrdProtein || undefined,
            },
          ],
        },
      },
      `Created manual order for ${newOrdName}`
    );
    if (ok) {
      setShowAddOrder(false);
      setNewOrdName("");
      setNewOrdPhone("");
      setNewOrdEmail("");
      setNewOrdAddress("");
      setNewOrdPostal("");
      setNewOrdNotes("");
      setNewOrdQty(1);
    }
  }

  async function handleEditOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOrder) return;
    const ok = await runAction(
      { action: "UPDATE_ORDER", order: editingOrder },
      `Updated order ${editingOrder.order_number}`
    );
    if (ok) setEditingOrder(null);
  }

  function exportOrdersCsv() {
    const header = [
      "Drop Period",
      "Order #",
      "Bag",
      "Customer",
      "Phone",
      "Email",
      "Handoff",
      "Slot / Address",
      "Items",
      "Subtotal",
      "Delivery",
      "GST 5%",
      "Total CAD",
      "Payment",
      "Kitchen",
      "Notes",
    ];
    const rows = scopedOrders.map((o) => [
      o.drop_id,
      o.order_number,
      o.bag_number,
      o.customer_name,
      o.customer_phone,
      o.customer_email,
      o.fulfillment_type,
      o.fulfillment_type === "ZONE_DELIVERY"
        ? `${o.delivery_address || ""} (${o.postal_code || ""})`
        : o.pickup_slot_label || "",
      o.items
        .map((i) => `${i.quantity}x ${i.name}${i.protein_choice ? ` (${i.protein_choice})` : ""}`)
        .join("; "),
      o.subtotal.toFixed(2),
      o.delivery_fee.toFixed(2),
      o.gst_amount.toFixed(2),
      o.total_paid.toFixed(2),
      o.payment_status,
      o.kitchen_status,
      o.customer_notes || "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nasims-orders-${resolvedPeriodId}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportWaitlistCsv() {
    if (!data) return;
    const header = ["VIP #", "First Name", "Phone", "Email", "Zone", "Status", "Joined", "Last Notified"];
    const rows = data.waitlist.map((w) => [
      `#${w.vip_number}`,
      w.first_name || "",
      w.phone_e164,
      w.email || "",
      w.preferred_zone,
      w.status,
      w.created_at,
      w.last_notified_at || "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nasims-vip-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSendVipBlast(testOnly: boolean) {
    if (!data) return;
    const activeEmailCount = data.waitlist.filter(
      (w) => w.status === "ACTIVE" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((w.email || "").trim())
    ).length;

    if (!testOnly) {
      if (activeEmailCount === 0) {
        showToast("No active VIP subscribers with valid emails to notify yet.", "err");
        return;
      }
      const modeName =
        blastMode === "MENU_PREVIEW"
          ? "Tuesday Menu Preview"
          : blastMode === "VIP_EARLY_ACCESS"
          ? "Wednesday 11 AM VIP Early-Access Link"
          : "Custom VIP Announcement";
      if (
        !window.confirm(
          `Send "${modeName}" email blast from orders@nasims.ca to ${activeEmailCount} active VIP subscriber(s)?`
        )
      ) {
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SEND_VIP_EMAIL_BLAST",
          mode: blastMode,
          customSubject: blastSubject.trim() || undefined,
          customMessage: blastMessage.trim() || undefined,
          testOnly,
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        window.location.reload();
        return;
      }
      if (!res.ok) {
        showToast(json.error || "Email blast failed.", "err");
        return;
      }
      setData(json);
      const sent = json.blastResult?.sentCount ?? 0;
      const failed = json.blastResult?.failedCount ?? 0;
      showToast(
        testOnly
          ? "Sent [TEST PREVIEW] email to your owner inbox — check Gmail!"
          : `VIP Email Blast sent to ${sent} subscriber(s)${failed > 0 ? ` (${failed} failed)` : ""}!`,
        failed > 0 && sent === 0 ? "err" : "ok"
      );
    } catch {
      showToast("Network error while sending VIP email blast.", "err");
    } finally {
      setBusy(false);
    }
  }

  function exportJsonBackup() {
    if (!data) return;
    const snapshot = {
      active_drop_id: data.active_drop_id,
      drops: data.drops,
      drop: data.drop,
      menu: data.menu,
      slots: data.slots,
      orders: data.orders,
      waitlist: data.waitlist,
      feedback: data.feedback,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nasims-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!window.confirm("Restore this backup? Current live data will be replaced.")) return;
      await runAction({ action: "IMPORT_BACKUP", snapshot: parsed }, "Backup restored cleanly!");
    } catch {
      showToast("Could not parse backup JSON file.", "err");
    } finally {
      e.target.value = "";
    }
  }

  if (!data || !currentDropObj) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1F1D1B] text-[#F6F1E9]">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#E2B660]">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading Nasim’s Operations Command Center...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1F1D1B] text-[#F6F1E9]">
      {/* TOP BAR + GLOBAL PERIOD SWITCHER */}
      <header className="sticky top-0 z-30 border-b border-[#F6F1E9]/10 bg-[#2B3529]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 text-[#F6F1E9] hover:border-[#E2B660]"
              title="View Storefront"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={90}
              height={28}
              className="h-6 w-auto"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
              <Database className="h-3 w-3" />
              {data.storageMode === "VERCEL_BLOB_PRIVATE" ? "Cloud DB Saved" : "Local File DB"}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                data.squareConfigured
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                  : "border-[#E2B660]/40 bg-[#C85A32]/20 text-[#E2B660]"
              }`}
              title={
                data.squareConfigured
                  ? "Square Canada live checkout is connected"
                  : "Add SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID, and SQUARE_WEBHOOK_SIGNATURE_KEY in Vercel before taking live card payments"
              }
            >
              {data.squareConfigured ? "Square Live" : "Square Keys Pending"}
            </span>

            {/* PERIOD SELECTOR */}
            <select
              aria-label="Filter by Weekly Drop Period"
              value={selectedPeriodId}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              className="rounded-xl border border-[#E2B660]/40 bg-[#1F1D1B] px-3 py-1.5 text-xs font-bold text-[#E2B660] outline-none"
            >
              <option value="ACTIVE">
                Active Week: {data.drop.service_date_label} ({data.drop.status})
              </option>
              <option value="ALL">All Weeks Combined ({data.drops.length} periods)</option>
              {data.drops.map((d) => (
                <option key={d.id} value={d.id}>
                  Batch #{String(d.drop_number).padStart(2, "0")} — {d.service_date_label} ({d.status})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportOrdersCsv}
              className="hidden items-center gap-1.5 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 px-3 py-2 text-xs font-semibold hover:border-[#E2B660] sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5 text-[#E2B660]" />
              Week CSV
            </button>
            <button
              type="button"
              onClick={loadSnapshot}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 hover:border-[#E2B660]"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 px-3 text-xs font-semibold hover:border-[#C85A32] hover:text-[#C85A32]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* 6 BIRD'S-EYE TABS */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {(
            [
              { id: "overview", label: "Overview", icon: LayoutDashboard },
              { id: "calendar", label: `Calendar & Drops (${data.drops.length})`, icon: Calendar },
              { id: "orders", label: `Orders (${scopedOrders.length})`, icon: ShoppingBag },
              { id: "menu", label: `Menu (${data.menu.length})`, icon: UtensilsCrossed },
              { id: "kitchen", label: "Kitchen & Routes", icon: ChefHat },
              { id: "customers", label: `Customers & Backup (${data.customers.length})`, icon: Users },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "bg-[#F6F1E9] text-[#1F1D1B]"
                    : "bg-[#1F1D1B]/50 text-[#F6F1E9]/80 hover:bg-[#1F1D1B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl ${
            toast.type === "err"
              ? "border-[#C85A32] bg-[#3B1D15]"
              : "border-[#E2B660] bg-[#2B3529]"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 text-[#E2B660]" />
          {toast.msg}
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* PERIOD-SCOPED KPI STRIP */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">
              {resolvedPeriodId === "ALL" ? "All-Time Paid Revenue" : `${currentDropObj.service_date_label} Revenue`}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#E2B660]">
              ${scopedTelemetry.revenue.toFixed(2)}
            </p>
            <p className="text-xs text-[#F6F1E9]/70">
              {scopedTelemetry.paidCount} paid orders (All-Time: ${data.telemetry.grossRevenue.toFixed(2)})
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Average Order Value</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              ${scopedTelemetry.aov.toFixed(2)}
            </p>
            <p className="text-xs text-[#E2B660]">Target: ${data.telemetry.aovTarget}+ CAD</p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Active Batch Remaining</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {data.telemetry.remainingMainBoxes} / {data.drop.weekly_box_cap} Boxes
            </p>
            <p className="text-xs text-[#F6F1E9]/70">
              Storefront: {data.drop.status} • SKU caps sum: {data.telemetry.sumMainSkuCaps ?? data.drop.weekly_box_cap}
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Protein Engineered</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#C85A32]">
              {scopedTelemetry.proteinKg} kg
            </p>
            <p className="text-xs text-[#F6F1E9]/70">
              {data.customers.length} unique customers • {data.waitlist.length} VIPs
            </p>
          </div>
        </div>

        {/* =========================================================
            TAB 1: BIRD'S-EYE OVERVIEW
           ========================================================= */}
        {tab === "overview" && (
          <div className="space-y-6">
            {/* COMING SOON COVER PAGE TOGGLE BANNER */}
            <div
              className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center ${
                data.drop.coming_soon_enabled
                  ? "border-[#C85A32] bg-[#3B1D15]"
                  : "border-[#F6F1E9]/10 bg-[#2B3529]"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    data.drop.coming_soon_enabled
                      ? "bg-[#C85A32] text-white"
                      : "bg-[#1F1D1B] text-[#E2B660]"
                  }`}
                >
                  {data.drop.coming_soon_enabled ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-extrabold">
                      “Coming Soon” Cover Page
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        data.drop.coming_soon_enabled
                          ? "bg-[#C85A32] text-white"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {data.drop.coming_soon_enabled
                        ? "COVER ACTIVE (PUBLIC HIDDEN)"
                        : "OFF (STOREFRONT PUBLIC)"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#F6F1E9]/80">
                    {data.drop.coming_soon_enabled
                      ? "Public visitors see only the branded Coming Soon + VIP Waitlist cover. You can still preview the real site using Admin Preview."
                      : "Turn this ON anytime you are updating the landing page or menu so public visitors see a clean Coming Soon cover instead."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {data.drop.coming_soon_enabled && (
                  <a
                    href="/?preview=1"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2B660]/50 bg-[#1F1D1B] px-3.5 py-2.5 text-xs font-bold text-[#E2B660] hover:bg-[#1F1D1B]/80"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Admin Preview ↗
                  </a>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      {
                        action: "SET_COMING_SOON",
                        enabled: !data.drop.coming_soon_enabled,
                      },
                      !data.drop.coming_soon_enabled
                        ? "Coming Soon cover is now ON — public storefront hidden!"
                        : "Coming Soon cover is OFF — storefront is live to the public!"
                    )
                  }
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    data.drop.coming_soon_enabled
                      ? "bg-emerald-500 text-[#1F1D1B] hover:bg-emerald-400"
                      : "bg-[#C85A32] text-white hover:bg-[#A94724]"
                  }`}
                >
                  {data.drop.coming_soon_enabled
                    ? "Turn OFF & Publish Site"
                    : "Turn ON Coming Soon Cover"}
                </button>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Active Storefront Quick Control */}
              <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                      Currently Live on nasims.ca •{" "}
                      {getEffectiveStoreState(data.drop).state}
                    </p>
                    <h2 className="mt-0.5 text-xl font-extrabold">{data.drop.title}</h2>
                    <p className="mt-1 text-[11px] text-[#F6F1E9]/70">
                      Time-gated automatically: orders are locked outside your Wed Open → Fri
                      Close window (even when status is LIVE).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("calendar")}
                    className="rounded-xl border border-[#E2B660]/40 px-3 py-1.5 text-xs font-bold text-[#E2B660] hover:bg-[#E2B660]/10"
                  >
                    Edit Calendar →
                  </button>
                </div>

                <div className="grid gap-2 rounded-xl bg-[#1F1D1B] p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-[#F6F1E9]/55">Order Window Opens</p>
                    <p className="mt-0.5 font-bold">{formatReadableDate(data.drop.drop_opens_at)}</p>
                  </div>
                  <div>
                    <p className="text-[#F6F1E9]/55">Order Window Closes</p>
                    <p className="mt-0.5 font-bold">{formatReadableDate(data.drop.drop_closes_at)}</p>
                  </div>
                  <div>
                    <p className="text-[#F6F1E9]/55">Saturday Service</p>
                    <p className="mt-0.5 font-bold text-[#E2B660]">{data.drop.service_date_label}</p>
                  </div>
                </div>

                {/* Quick Master Weekly Box Cap Control */}
                <div className="rounded-xl border border-[#E2B660]/25 bg-[#1F1D1B] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#E2B660]">
                      Total Weekly Box Cap (Hard Ceiling)
                    </span>
                    <span className="tabular-nums text-[#F6F1E9]/70">
                      Sold {data.telemetry.totalMainSold ?? 0} • Remaining {data.telemetry.remainingMainBoxes}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={quickBoxCap}
                      onChange={(e) => setQuickBoxCap(Math.max(1, Number(e.target.value)))}
                      className="w-24 rounded-xl border border-[#F6F1E9]/20 bg-[#2B3529] px-3 py-1.5 text-sm font-bold tabular-nums outline-none focus:border-[#E2B660]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          {
                            action: "UPDATE_DROP_PERIOD",
                            drop: { id: data.active_drop_id, weekly_box_cap: quickBoxCap },
                            autoSyncSkuCaps: false,
                          },
                          `Updated weekly box cap to ${quickBoxCap} boxes!`
                        )
                      }
                      className="rounded-xl bg-[#E2B660] px-3 py-1.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                    >
                      Save Cap
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          {
                            action: "UPDATE_DROP_PERIOD",
                            drop: { id: data.active_drop_id, weekly_box_cap: quickBoxCap },
                            autoSyncSkuCaps: true,
                          },
                          `Set weekly cap to ${quickBoxCap} and scaled Main SKU caps to match!`
                        )
                      }
                      className="rounded-xl border border-[#E2B660]/40 bg-[#2B3529] px-3 py-1.5 text-xs font-semibold text-[#E2B660] hover:bg-[#E2B660]/15"
                    >
                      Save & Split Main SKUs
                    </button>
                  </div>
                </div>

                {/* Quick Editable Pickup Location Control */}
                <div className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#E2B660]">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Pickup Location (Live on Site, Checkout &amp; Emails)</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={quickPickupLocation}
                      onChange={(e) => setQuickPickupLocation(e.target.value)}
                      placeholder="e.g. Permitted Calgary Kitchen • 16 Ave & Centre St N"
                      className="min-w-[220px] flex-1 rounded-xl border border-[#F6F1E9]/20 bg-[#2B3529] px-3 py-1.5 text-xs font-medium text-[#F6F1E9] outline-none focus:border-[#E2B660]"
                    />
                    <button
                      type="button"
                      disabled={busy || !quickPickupLocation.trim()}
                      onClick={() =>
                        runAction(
                          {
                            action: "UPDATE_DROP_PERIOD",
                            drop: {
                              id: data.active_drop_id,
                              pickup_location_label: quickPickupLocation.trim(),
                            },
                          },
                          "Updated pickup location across storefront, checkout & emails!"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#E2B660] px-3.5 py-1.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B] disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Location
                    </button>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-[#F6F1E9]/75">
                    Quick Storefront Status Switch:
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(["LIVE", "WAITLIST", "SOLD_OUT", "CLOSED"] as DropStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "SET_DROP_STATUS", dropId: data.active_drop_id, status: st },
                            `Storefront status set to ${st}`
                          )
                        }
                        className={`rounded-xl py-2.5 text-xs font-bold transition ${
                          data.drop.status === st
                            ? "bg-[#E2B660] text-[#1F1D1B]"
                            : "border border-[#F6F1E9]/15 bg-[#1F1D1B] hover:border-[#E2B660]"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Weekly Period Archive Ledger */}
              <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-extrabold">Weekly Periods & Saved History</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setTab("calendar");
                      openNewDropModal();
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#C85A32] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A94724]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Schedule Week
                  </button>
                </div>
                <div className="space-y-2">
                  {data.drops.map((d) => {
                    const st = data.periodStats[d.id] || {
                      orderCount: 0,
                      revenue: 0,
                      aov: 0,
                    };
                    const isActive = d.id === data.active_drop_id;
                    return (
                      <div
                        key={d.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs ${
                          isActive
                            ? "border-[#E2B660] bg-[#1F1D1B]"
                            : "border-[#F6F1E9]/10 bg-[#1F1D1B]/60"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{d.service_date_label}</span>
                            {isActive && (
                              <span className="rounded bg-[#E2B660] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1F1D1B]">
                                ACTIVE ON SITE
                              </span>
                            )}
                            <span className="rounded bg-[#2B3529] px-1.5 py-0.5 text-[10px] font-bold">
                              {d.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#F6F1E9]/65">{d.title}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-bold text-[#E2B660]">${st.revenue.toFixed(2)} CAD</p>
                          <p className="text-[#F6F1E9]/65">{st.orderCount} orders</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 2: CALENDAR & WEEKLY DROPS SCHEDULER
           ========================================================= */}
        {tab === "calendar" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">Weekly Drop Calendar & Scheduler</h2>
                <p className="text-xs text-[#F6F1E9]/70">
                  Schedule upcoming weeks, edit Wednesday–Friday order windows, switch the live
                  week on nasims.ca, or archive completed weeks permanently.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewDropModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A94724]"
              >
                <Plus className="h-4 w-4" />
                Schedule New Week
              </button>
            </div>

            {/* SCHEDULE NEW WEEK FORM */}
            {showNewDropForm && (
              <form
                onSubmit={handleCreateDropSubmit}
                className="space-y-4 rounded-2xl border border-[#E2B660]/40 bg-[#2B3529] p-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#E2B660]">
                    Schedule a New Weekly Drop Period
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowNewDropForm(false)}
                    className="text-[#F6F1E9]/60 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold">Batch Title *</label>
                    <input
                      type="text"
                      required
                      value={newDropTitle}
                      onChange={(e) => setNewDropTitle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Initial Status</label>
                    <select
                      value={newDropStatus}
                      onChange={(e) => setNewDropStatus(e.target.value as DropStatus)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    >
                      <option value="WAITLIST">WAITLIST (Countdown)</option>
                      <option value="LIVE">LIVE (Open Now)</option>
                      <option value="DRAFT">DRAFT (Hidden)</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold">Order Window Opens (Wed) *</label>
                    <input
                      type="datetime-local"
                      required
                      value={newDropOpens}
                      onChange={(e) => setNewDropOpens(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Order Window Closes (Fri) *</label>
                    <input
                      type="datetime-local"
                      required
                      value={newDropCloses}
                      onChange={(e) => setNewDropCloses(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Saturday Service Start *</label>
                    <input
                      type="datetime-local"
                      required
                      value={newDropService}
                      onChange={(e) => setNewDropService(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold">Weekly Box Cap</label>
                    <input
                      type="number"
                      min={1}
                      value={newDropBoxCap}
                      onChange={(e) => setNewDropBoxCap(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Max Delivery Stops</label>
                    <input
                      type="number"
                      min={0}
                      value={newDropDelCap}
                      onChange={(e) => setNewDropDelCap(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 rounded-xl bg-[#1F1D1B] px-3 py-2.5 text-xs font-semibold w-full">
                      <input
                        type="checkbox"
                        checked={newDropMakeActive}
                        onChange={(e) => setNewDropMakeActive(e.target.checked)}
                        className="h-4 w-4 accent-[#E2B660]"
                      />
                      Set as Active Week immediately
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                >
                  <Save className="h-4 w-4" />
                  Save Weekly Drop to Calendar
                </button>
              </form>
            )}

            {/* ALL SCHEDULED WEEKS LIST */}
            <div className="grid gap-4 md:grid-cols-2">
              {data.drops.map((d) => {
                const st = data.periodStats[d.id] || {
                  orderCount: 0,
                  paidCount: 0,
                  revenue: 0,
                  proteinKg: 0,
                };
                const isActive = d.id === data.active_drop_id;
                return (
                  <div
                    key={d.id}
                    className={`rounded-2xl border p-5 space-y-3 ${
                      isActive
                        ? "border-[#E2B660] bg-[#2B3529]"
                        : "border-[#F6F1E9]/10 bg-[#2B3529]/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[#E2B660]">
                            Batch #{String(d.drop_number).padStart(2, "0")}
                          </span>
                          <span className="rounded bg-[#1F1D1B] px-2 py-0.5 text-[11px] font-bold">
                            {d.status}
                          </span>
                          {isActive && (
                            <span className="rounded bg-[#E2B660] px-2 py-0.5 text-[10px] font-extrabold text-[#1F1D1B]">
                              LIVE ON STOREFRONT
                            </span>
                          )}
                          {d.archived_at && (
                            <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              ARCHIVED
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-lg font-extrabold">{d.title}</h3>
                        <p className="text-xs font-semibold text-[#E2B660]">
                          Service: {d.service_date_label}
                        </p>
                      </div>
                      <div className="text-right text-xs tabular-nums">
                        <p className="font-extrabold text-[#E2B660]">${st.revenue.toFixed(2)}</p>
                        <p className="text-[#F6F1E9]/70">{st.orderCount} orders</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#1F1D1B] p-3 text-xs">
                      <div>
                        <p className="text-[#F6F1E9]/55">Opens</p>
                        <p className="font-semibold">{formatReadableDate(d.drop_opens_at)}</p>
                      </div>
                      <div>
                        <p className="text-[#F6F1E9]/55">Closes</p>
                        <p className="font-semibold">{formatReadableDate(d.drop_closes_at)}</p>
                      </div>
                      <div>
                        <p className="text-[#F6F1E9]/55">Weekly Box Cap</p>
                        <p className="font-bold text-[#E2B660] tabular-nums">
                          {d.weekly_box_cap} boxes
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingDrop(structuredClone(d))}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold hover:border-[#E2B660]"
                      >
                        <Calendar className="h-3.5 w-3.5 text-[#E2B660]" />
                        Edit Dates & Settings
                      </button>

                      {!isActive && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              { action: "SET_ACTIVE_DROP", dropId: d.id },
                              `Switched live storefront to ${d.title}`
                            )
                          }
                          className="rounded-xl bg-[#E2B660] px-3 py-1.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                        >
                          Make Active Week
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Archive "${d.title}"? This marks it COMPLETED and saves an immutable weekly archive file in Private Cloud Storage.`
                            )
                          ) {
                            runAction(
                              { action: "ARCHIVE_DROP_PERIOD", dropId: d.id },
                              `Archived ${d.title} permanently to cloud storage!`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive Week
                      </button>

                      {st.orderCount === 0 && data.drops.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete empty drop "${d.title}"?`)) {
                              runAction(
                                { action: "DELETE_DROP_PERIOD", dropId: d.id },
                                `Deleted ${d.title}`
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#C85A32]/40 bg-[#1F1D1B] px-2.5 py-1.5 text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* SATURDAY AFTERNOON PICKUP SLOTS & LOCATION FOR SELECTED DROP */}
            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h3 className="text-lg font-extrabold">
                  Pickup Location &amp; Slots for {currentDropObj.service_date_label}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#E2B660]" />
                  <input
                    type="text"
                    value={quickPickupLocation}
                    onChange={(e) => setQuickPickupLocation(e.target.value)}
                    placeholder="Pickup address / commercial kitchen label"
                    className="min-w-[260px] rounded-xl border border-[#F6F1E9]/20 bg-[#1F1D1B] px-3 py-1.5 text-xs outline-none focus:border-[#E2B660]"
                  />
                  <button
                    type="button"
                    disabled={busy || !quickPickupLocation.trim()}
                    onClick={() =>
                      runAction(
                        {
                          action: "UPDATE_DROP_PERIOD",
                          drop: {
                            id: currentDropObj.id,
                            pickup_location_label: quickPickupLocation.trim(),
                          },
                        },
                        `Saved pickup location for ${currentDropObj.service_date_label}!`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-[#E2B660] px-3 py-1.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                  >
                    <Save className="h-3.5 w-3.5" /> Save Location
                  </button>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {scopedSlots.length === 0 ? (
                  <p className="text-xs text-[#F6F1E9]/65 sm:col-span-2 lg:col-span-3">
                    No pickup slots configured for this week yet. Add one below.
                  </p>
                ) : (
                  scopedSlots.map((s) => (
                    <div
                      key={s.id}
                      className={`flex items-center justify-between gap-2 rounded-xl bg-[#1F1D1B] px-3.5 py-2.5 text-xs ${
                        s.is_hidden ? "opacity-60 border border-dashed border-[#F6F1E9]/20" : ""
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-bold">
                          {s.label}
                          {s.wave && (
                            <span className="ml-1.5 rounded bg-[#E2B660]/20 px-1.5 py-0.5 text-[10px] text-[#E2B660]">
                              {s.wave}
                            </span>
                          )}
                          {s.is_hidden && (
                            <span className="ml-1.5 rounded bg-[#C85A32]/30 px-1.5 py-0.5 text-[10px] text-[#F6F1E9]">
                              HIDDEN
                            </span>
                          )}
                        </p>
                        <p className="text-[#F6F1E9]/65 tabular-nums">
                          Booked {s.booked_count} / {s.max_capacity}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={busy || s.max_capacity <= 1}
                          onClick={() =>
                            runAction(
                              {
                                action: "UPDATE_SLOT",
                                slot: { id: s.id, max_capacity: Math.max(1, s.max_capacity - 1) },
                              },
                              `Reduced ${s.label} cap to ${Math.max(1, s.max_capacity - 1)}`
                            )
                          }
                          className="rounded-lg border border-[#F6F1E9]/15 px-2 py-1 font-bold hover:border-[#E2B660] disabled:opacity-40"
                          title="Decrease capacity by 1"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                action: "UPDATE_SLOT",
                                slot: { id: s.id, max_capacity: s.max_capacity + 1 },
                              },
                              `Increased ${s.label} cap to ${s.max_capacity + 1}`
                            )
                          }
                          className="rounded-lg border border-[#F6F1E9]/15 px-2 py-1 font-bold hover:border-[#E2B660]"
                          title="Increase capacity by 1"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                action: "UPDATE_SLOT",
                                slot: { id: s.id, is_hidden: !s.is_hidden },
                              },
                              s.is_hidden ? `Restored ${s.label} on checkout` : `Hidden ${s.label} from checkout`
                            )
                          }
                          className="rounded-lg border border-[#F6F1E9]/15 p-1.5 text-[#F6F1E9]/80 hover:border-[#E2B660]"
                          title={s.is_hidden ? "Show on checkout" : "Hide from checkout"}
                        >
                          {s.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Permanently delete slot "${s.label}"?`)) {
                              runAction(
                                { action: "DELETE_SLOT", slotId: s.id },
                                `Deleted slot ${s.label}`
                              );
                            }
                          }}
                          className="rounded-lg border border-[#C85A32]/40 p-1.5 text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                          title="Delete slot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSlotLabel.trim()) return;
                  runAction(
                    {
                      action: "CREATE_SLOT",
                      slot: {
                        drop_id: currentDropObj.id,
                        label: newSlotLabel,
                        wave: newSlotWave,
                        max_capacity: Number(newSlotCap),
                      },
                    },
                    `Added slot ${newSlotLabel}`
                  ).then((ok) => {
                    if (ok) setNewSlotLabel("");
                  });
                }}
                className="flex flex-wrap items-center gap-2 border-t border-[#F6F1E9]/10 pt-4"
              >
                <input
                  type="text"
                  required
                  placeholder="New slot e.g. 4:30 PM – 5:30 PM"
                  value={newSlotLabel}
                  onChange={(e) => setNewSlotLabel(e.target.value)}
                  className="min-w-[200px] flex-1 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                />
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={newSlotCap}
                  onChange={(e) => setNewSlotCap(Number(e.target.value))}
                  className="w-20 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                />
                <select
                  value={newSlotWave}
                  onChange={(e) => setNewSlotWave(e.target.value as "LUNCH" | "DINNER")}
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                >
                  <option value="LUNCH">Wave 1: Lunch (12:30–2:30 PM)</option>
                  <option value="DINNER">Wave 2: Dinner (4:30–6:30 PM)</option>
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-[#C85A32] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94724]"
                >
                  + Add Slot
                </button>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 3: ORDERS MANAGER (SCOPED TO SELECTED WEEK)
           ========================================================= */}
        {tab === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[220px] flex-1 max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F6F1E9]/45" />
                  <input
                    type="text"
                    placeholder="Search order #, name, phone, email..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] py-2.5 pl-9 pr-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660]"
                  />
                </div>
                <select
                  value={orderStatusFilter}
                  onChange={(e) =>
                    setOrderStatusFilter(e.target.value as "ALL" | PaymentStatus)
                  }
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-3 py-2.5 text-xs font-bold outline-none"
                >
                  <option value="ALL">All Payments</option>
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setShowAddOrder((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A94724]"
              >
                <Plus className="h-4 w-4" />
                {showAddOrder ? "Close Form" : "Add Manual Order"}
              </button>
            </div>

            {showAddOrder && (
              <form
                onSubmit={handleManualOrderSubmit}
                className="space-y-4 rounded-2xl border border-[#E2B660]/40 bg-[#2B3529] p-5"
              >
                <h3 className="text-base font-bold text-[#E2B660]">
                  Add Manual Order (Phone / Walk-In / VIP)
                </h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="Customer Name *"
                    value={newOrdName}
                    onChange={(e) => setNewOrdName(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Phone *"
                    value={newOrdPhone}
                    onChange={(e) => setNewOrdPhone(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={newOrdEmail}
                    onChange={(e) => setNewOrdEmail(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <select
                    value={newOrdSku}
                    onChange={(e) => setNewOrdSku(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none sm:col-span-2"
                  >
                    {data.menu.map((m) => (
                      <option key={m.id} value={m.sku}>
                        {m.sku} — {m.name} (${m.base_price})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newOrdQty}
                    onChange={(e) => setNewOrdQty(Number(e.target.value))}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                  <select
                    value={newOrdProtein}
                    onChange={(e) => setNewOrdProtein(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  >
                    <option value="">Protein: Default</option>
                    <option value="Beef & Chicken">Beef & Chicken</option>
                    <option value="Beef">Beef</option>
                    <option value="Chicken">Chicken</option>
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={newOrdFulfillment}
                    onChange={(e) => setNewOrdFulfillment(e.target.value as FulfillmentType)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  >
                    <option value="KITCHEN_PICKUP">Permitted Kitchen Pickup</option>
                    <option value="ZONE_DELIVERY">Calgary Zone Delivery</option>
                  </select>
                  {newOrdFulfillment !== "ZONE_DELIVERY" ? (
                    <select
                      value={newOrdSlotId}
                      onChange={(e) => setNewOrdSlotId(e.target.value)}
                      className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    >
                      {scopedSlots.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        type="text"
                        required
                        placeholder="Street Address"
                        value={newOrdAddress}
                        onChange={(e) => setNewOrdAddress(e.target.value)}
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Postal (T2N 1N4)"
                        value={newOrdPostal}
                        onChange={(e) => setNewOrdPostal(e.target.value)}
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm uppercase outline-none"
                      />
                    </>
                  )}
                  <select
                    value={newOrdPayStatus}
                    onChange={(e) => setNewOrdPayStatus(e.target.value as PaymentStatus)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  >
                    {PAYMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Optional notes"
                  value={newOrdNotes}
                  onChange={(e) => setNewOrdNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B]"
                >
                  <Save className="h-4 w-4" /> Save Order
                </button>
              </form>
            )}

            <div className="space-y-3">
              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-8 text-center text-sm text-[#F6F1E9]/65">
                  No orders recorded for this period yet.
                </div>
              ) : (
                filteredOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4"
                  >
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="text-[#E2B660]">{order.order_number}</span>
                          <span className="rounded bg-[#1F1D1B] px-2 py-0.5 text-[11px]">
                            {order.bag_number}
                          </span>
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[11px] text-emerald-300">
                            {order.payment_status}
                          </span>
                          <span className="text-[#F6F1E9]/65">
                            {order.fulfillment_type === "ZONE_DELIVERY"
                              ? `Delivery (${order.postal_code || order.delivery_zone})`
                              : order.pickup_slot_label || order.fulfillment_type}
                          </span>
                        </div>
                        <p className="text-base font-bold">
                          {order.customer_name}{" "}
                          <span className="text-xs font-normal text-[#F6F1E9]/70">
                            • {order.customer_phone} • {order.customer_email}
                          </span>
                        </p>
                        <p className="text-xs text-[#F6F1E9]/85">
                          {order.items
                            .map(
                              (i) =>
                                `${i.quantity}× ${i.name}${
                                  i.protein_choice ? ` (${i.protein_choice})` : ""
                                }`
                            )
                            .join("  •  ")}
                        </p>
                        <p className="text-xs tabular-nums text-[#F6F1E9]/70">
                          Total:{" "}
                          <strong className="text-[#E2B660]">
                            ${order.total_paid.toFixed(2)} CAD
                          </strong>{" "}
                          (incl. 5% AB GST ${order.gst_amount.toFixed(2)})
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={order.kitchen_status}
                          onChange={(e) =>
                            runAction(
                              {
                                action: "ADVANCE_KITCHEN_STATUS",
                                orderId: order.id,
                                kitchenStatus: e.target.value,
                              },
                              `${order.order_number} → ${e.target.value}`
                            )
                          }
                          className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs font-bold text-[#E2B660] outline-none"
                        >
                          {KITCHEN_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setEditingOrder(structuredClone(order))}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs font-semibold hover:border-[#E2B660]"
                        >
                          <Edit3 className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete order ${order.order_number}?`)) {
                              runAction(
                                { action: "DELETE_ORDER", orderId: order.id },
                                `Deleted ${order.order_number}`
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#C85A32]/50 bg-[#1F1D1B] px-3 py-2 text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 4: MENU MANAGER (FULL CRUD)
           ========================================================= */}
        {tab === "menu" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">Menu & Inventory Manager</h2>
                <p className="text-xs text-[#F6F1E9]/70">
                  Two-layer inventory: your <strong>Master Weekly Box Cap</strong> hard-stops total
                  main boxes across all dishes, while each dish’s <strong>Batch Cap</strong> limits
                  that specific SKU.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewMenuForm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A94724]"
              >
                <Plus className="h-4 w-4" /> Add New Dish
              </button>
            </div>

            {/* MASTER WEEKLY BOX CAP CONTROL BAR */}
            <div className="rounded-2xl border border-[#E2B660]/35 bg-[#2B3529] p-4 space-y-3">
              <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                    Master Batch Capacity ({data.drop.service_date_label})
                  </p>
                  <p className="text-xs text-[#F6F1E9]/80 tabular-nums">
                    Master Weekly Box Cap: <strong className="text-white">{data.drop.weekly_box_cap}</strong> •
                    Sum of Active Main SKU Caps:{" "}
                    <strong className="text-white">{data.telemetry.sumMainSkuCaps ?? 0}</strong> •
                    Main Boxes Sold:{" "}
                    <strong className="text-[#E2B660]">{data.telemetry.totalMainSold ?? 0}</strong> •
                    Remaining Open:{" "}
                    <strong className="text-emerald-300">{data.telemetry.remainingMainBoxes}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">Total Box Cap:</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={quickBoxCap}
                    onChange={(e) => setQuickBoxCap(Math.max(1, Number(e.target.value)))}
                    className="w-24 rounded-xl border border-[#F6F1E9]/20 bg-[#1F1D1B] px-3 py-1.5 text-sm font-bold tabular-nums outline-none focus:border-[#E2B660]"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        {
                          action: "UPDATE_DROP_PERIOD",
                          drop: { id: data.active_drop_id, weekly_box_cap: quickBoxCap },
                          autoSyncSkuCaps: false,
                        },
                        `Saved Master Weekly Box Cap (${quickBoxCap} boxes)`
                      )
                    }
                    className="rounded-xl bg-[#E2B660] px-3.5 py-2 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                  >
                    Save Cap Only
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        {
                          action: "UPDATE_DROP_PERIOD",
                          drop: { id: data.active_drop_id, weekly_box_cap: quickBoxCap },
                          autoSyncSkuCaps: true,
                        },
                        `Updated Weekly Cap to ${quickBoxCap} and auto-split across Main SKUs!`
                      )
                    }
                    className="rounded-xl border border-[#E2B660]/45 bg-[#1F1D1B] px-3.5 py-2 text-xs font-bold text-[#E2B660] hover:bg-[#E2B660]/15"
                  >
                    Save & Auto-Split Main SKUs
                  </button>
                </div>
              </div>
              {(data.telemetry.sumMainSkuCaps ?? 0) < data.drop.weekly_box_cap && (
                <p className="rounded-xl border border-[#C85A32]/50 bg-[#3B1D15] px-3 py-2 text-xs text-[#F6F1E9]/90">
                  Note: Your active Main SKU caps currently sum to{" "}
                  <strong>{data.telemetry.sumMainSkuCaps}</strong>, which is lower than your Master
                  Cap of <strong>{data.drop.weekly_box_cap}</strong>. Click{" "}
                  <strong>Save &amp; Auto-Split Main SKUs</strong> (or raise individual SKU caps
                  below) if you want customers to be able to claim all {data.drop.weekly_box_cap}{" "}
                  boxes.
                </p>
              )}
            </div>

            {menuFormOpen && (
              <form
                onSubmit={handleMenuFormSubmit}
                className="space-y-4 rounded-2xl border border-[#E2B660]/40 bg-[#2B3529] p-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#E2B660]">
                    {editingMenuId ? `Edit Dish (${mSku})` : "Add New Dish"}
                  </h3>
                  <button type="button" onClick={() => setMenuFormOpen(false)}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-4">
                  <input
                    type="text"
                    required
                    placeholder="SKU *"
                    value={mSku}
                    onChange={(e) => setMSku(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm uppercase outline-none"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Dish Name *"
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none sm:col-span-2"
                  />
                  <select
                    value={mCategory}
                    onChange={(e) => setMCategory(e.target.value as MenuCategory)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  >
                    <option value="MAIN_BOX">Shareable Main Box (Feeds 2–4)</option>
                    <option value="ADD_ON">Bread / Extra Protein</option>
                    <option value="DESSERT">Dessert</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Price ($)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      value={mPrice}
                      onChange={(e) => setMPrice(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Feeds (#)</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={mServings}
                      onChange={(e) => setMServings(Math.max(1, Number(e.target.value)))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Batch Cap</label>
                    <input
                      type="number"
                      min={0}
                      value={mCap}
                      onChange={(e) => setMCap(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Sold Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={mSold}
                      onChange={(e) => setMSold(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Protein (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={mProtein}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value));
                        setMProtein(v);
                        if (mAutoCalcCal) setMCalories(calculateExactCalories(v, mCarbs, mFat));
                      }}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Carbs (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={mCarbs}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value));
                        setMCarbs(v);
                        if (mAutoCalcCal) setMCalories(calculateExactCalories(mProtein, v, mFat));
                      }}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Fat (g)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={mFat}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value));
                        setMFat(v);
                        if (mAutoCalcCal) setMCalories(calculateExactCalories(mProtein, mCarbs, v));
                      }}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] text-[#F6F1E9]/70">Calories</label>
                      <label className="inline-flex cursor-pointer items-center gap-1 text-[10px] font-bold text-[#E2B660]">
                        <input
                          type="checkbox"
                          checked={mAutoCalcCal}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setMAutoCalcCal(on);
                            if (on) setMCalories(calculateExactCalories(mProtein, mCarbs, mFat));
                          }}
                          className="h-3 w-3 accent-[#E2B660]"
                        />
                        Auto
                      </label>
                    </div>
                    <input
                      type="number"
                      min={0}
                      readOnly={mAutoCalcCal}
                      value={
                        mAutoCalcCal
                          ? calculateExactCalories(mProtein, mCarbs, mFat)
                          : mCalories
                      }
                      onChange={(e) => setMCalories(Number(e.target.value))}
                      className={`mt-1 w-full rounded-xl border px-2.5 py-2 text-sm font-bold tabular-nums outline-none ${
                        mAutoCalcCal
                          ? "border-[#E2B660]/40 bg-[#1F1D1B]/70 text-[#E2B660]"
                          : "border-[#F6F1E9]/15 bg-[#1F1D1B]"
                      }`}
                    />
                  </div>
                </div>

                {/* LIVE PRECISION MACRO & CALORIE TELEMETRY + USDA INGREDIENT BUILDER */}
                <div className="space-y-3 rounded-2xl border border-[#E2B660]/30 bg-[#1F1D1B] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                      <span className="font-bold text-[#E2B660]">
                        Exact Formula: 4({Math.round(mProtein)}) + 4({Math.round(mCarbs)}) + 9(
                        {Math.round(mFat)}) = {liveMacroAnalytics.expectedKcal} kcal
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          liveMacroAnalytics.varianceKcal === 0
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-[#C85A32]/30 text-[#F6F1E9]"
                        }`}
                      >
                        {liveMacroAnalytics.varianceKcal === 0
                          ? "0 kcal variance"
                          : `${liveMacroAnalytics.varianceKcal > 0 ? "+" : ""}${liveMacroAnalytics.varianceKcal} kcal drift`}
                      </span>
                      <span className="text-[#F6F1E9]/80">
                        Per Person: <strong>{liveMacroAnalytics.perPersonProtein}g P</strong> ·{" "}
                        {liveMacroAnalytics.perPersonCarbs}g C · {liveMacroAnalytics.perPersonFat}g F ·{" "}
                        <strong>{liveMacroAnalytics.perPersonKcal} kcal</strong> ($
                        {liveMacroAnalytics.pricePerPerson.toFixed(2)}/person)
                      </span>
                      <span className="text-[#F6F1E9]/65">
                        Split: {liveMacroAnalytics.proteinPct}% P / {liveMacroAnalytics.carbsPct}% C /{" "}
                        {liveMacroAnalytics.fatPct}% F • {liveMacroAnalytics.proteinPerDollar}g P/$1
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRecipeCalc((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2B660]/40 bg-[#2B3529] px-3 py-1.5 text-[11px] font-bold text-[#E2B660] hover:bg-[#E2B660]/15"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      {showRecipeCalc ? "Hide USDA Ingredient Calculator" : "USDA Recipe Calculator"}
                    </button>
                  </div>

                  {showRecipeCalc && (
                    <div className="space-y-2.5 border-t border-[#F6F1E9]/10 pt-3">
                      <p className="text-[11px] text-[#F6F1E9]/70">
                        Weigh your ingredients in <strong>Cooked g</strong> OR{" "}
                        <strong>Raw g</strong> (raw meat/mushrooms/rice auto-apply real cooking
                        yield shrinkage!), then click <strong>Apply Exact Macros</strong>.
                      </p>
                      <div className="space-y-2">
                        {recipeLines.map((line, idx) => (
                          <div key={idx} className="flex flex-wrap items-center gap-2">
                            <select
                              value={line.ingredientId}
                              onChange={(e) =>
                                setRecipeLines((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, ingredientId: e.target.value } : r
                                  )
                                )
                              }
                              className="min-w-[220px] flex-1 rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-2.5 py-1.5 text-xs outline-none"
                            >
                              {USDA_INGREDIENT_DB.map((ing) => (
                                <option key={ing.id} value={ing.id}>
                                  {ing.label} ({ing.proteinPer100g}P/{ing.carbsPer100g}C/
                                  {ing.fatPer100g}F per 100g)
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={line.grams}
                              onChange={(e) =>
                                setRecipeLines((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, grams: Math.max(0, Number(e.target.value)) }
                                      : r
                                  )
                                )
                              }
                              className="w-20 rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-2.5 py-1.5 text-xs tabular-nums outline-none"
                            />
                            <span className="text-[11px] text-[#F6F1E9]/60">g</span>
                            <select
                              value={line.basis}
                              onChange={(e) =>
                                setRecipeLines((prev) =>
                                  prev.map((r, i) =>
                                    i === idx
                                      ? { ...r, basis: e.target.value as "COOKED" | "RAW" }
                                      : r
                                  )
                                )
                              }
                              className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-2.5 py-1.5 text-xs outline-none"
                            >
                              <option value="COOKED">Cooked / As-Served</option>
                              <option value="RAW">Raw (Auto-Shrinkage)</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setRecipeLines((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="rounded-lg border border-[#C85A32]/40 p-1.5 text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setRecipeLines((prev) => [
                                ...prev,
                                { ingredientId: "cremini_mushrooms", grams: 75, basis: "COOKED" },
                              ])
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-[#F6F1E9]/20 px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#E2B660]"
                          >
                            <Plus className="h-3 w-3" /> Add Ingredient
                          </button>
                          <span className="tabular-nums text-[11px] text-[#F6F1E9]/85">
                            Exact Total ({liveRecipeSummary.cookedWeightTotalG}g served):{" "}
                            <strong className="text-[#E2B660]">
                              {liveRecipeSummary.rawProtein}g P / {liveRecipeSummary.rawCarbs}g C /{" "}
                              {liveRecipeSummary.rawFat}g F
                            </strong>{" "}
                            (Fiber {liveRecipeSummary.rawFiber}g) →{" "}
                            <strong>{liveRecipeSummary.rounded.calories} kcal</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const r = liveRecipeSummary.rounded;
                            setMProtein(r.protein_grams);
                            setMCarbs(r.carbs_grams);
                            setMFat(r.fat_grams);
                            setMCalories(r.calories);
                            setMAutoCalcCal(true);
                            showToast(
                              `Applied exact USDA recipe macros: ${r.protein_grams}P / ${r.carbs_grams}C / ${r.fat_grams}F = ${r.calories} kcal`
                            );
                          }}
                          className="rounded-xl bg-[#E2B660] px-3.5 py-1.5 text-[11px] font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                        >
                          Apply Exact Macros to Dish
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Serving Style Badge</label>
                    <input
                      type="text"
                      placeholder="e.g. Served Hot • Ready to Eat / Served Chilled"
                      value={mServingStyle}
                      onChange={(e) => setMServingStyle(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#F6F1E9]/70">Allergens Line</label>
                    <input
                      type="text"
                      placeholder="e.g. Contains: Wheat/Gluten, Dairy."
                      value={mAllergens}
                      onChange={(e) => setMAllergens(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Dish Description"
                  value={mDesc}
                  onChange={(e) => setMDesc(e.target.value)}
                  className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <input
                      type="text"
                      placeholder="Image URL"
                      value={mImage}
                      onChange={(e) => setMImage(e.target.value)}
                      className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {IMAGE_PRESETS.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          onClick={() => setMImage(p.url)}
                          className="rounded bg-[#1F1D1B] px-2 py-0.5 text-[10px] text-[#E2B660]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Reheating instructions"
                    value={mReheat}
                    onChange={(e) => setMReheat(e.target.value)}
                    className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-6 text-xs font-semibold">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mProteinChoices}
                      onChange={(e) => setMProteinChoices(e.target.checked)}
                      className="h-4 w-4 accent-[#E2B660]"
                    />
                    Enable protein selector (Beef / Chicken / Half &amp; Half)
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mHalalAvailable}
                      onChange={(e) => setMHalalAvailable(e.target.checked)}
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Show &ldquo;Halal Available&rdquo; badge
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mActive}
                      onChange={(e) => setMActive(e.target.checked)}
                      className="h-4 w-4 accent-[#E2B660]"
                    />
                    Visible on live storefront
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B]"
                >
                  <Save className="h-4 w-4" /> Save Dish
                </button>
              </form>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {data.menu.map((item) => {
                const soldOut = item.sold_qty >= item.initial_cap;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#1F1D1B]">
                        <Image
                          src={item.image_url}
                          alt={item.name}
                          fill
                          className="object-cover"
                          sizes="64px"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#E2B660]">
                          {item.sku} • {item.category}
                        </p>
                        <h3 className="truncate text-base font-bold">{item.name}</h3>
                        <p className="text-xs tabular-nums text-[#F6F1E9]/80">
                          ${item.base_price} CAD • {item.protein_grams}g Protein • Sold{" "}
                          {item.sold_qty}/{item.initial_cap}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditMenuForm(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold hover:border-[#E2B660]"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "TOGGLE_SKU_SOLDOUT", id: item.id },
                            soldOut ? `Restocked ${item.name}` : `Marked ${item.name} SOLD OUT`
                          )
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                          soldOut ? "bg-[#E2B660] text-[#1F1D1B]" : "bg-[#C85A32] text-white"
                        }`}
                      >
                        {soldOut ? "Restock (+5)" : "Mark Sold Out"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${item.name}"?`)) {
                            runAction(
                              { action: "DELETE_MENU_ITEM", id: item.id },
                              `Deleted ${item.name}`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#C85A32]/40 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 5: KITCHEN PREP & ROUTES (SCOPED TO SELECTED WEEK)
           ========================================================= */}
        {tab === "kitchen" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex items-center gap-2 text-[#E2B660]">
                <ChefHat className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-[#F6F1E9]">
                  Production Sheet ({currentDropObj.service_date_label})
                </h2>
              </div>
              <div className="space-y-2">
                {Object.entries(scopedPrepTotals).length === 0 ? (
                  <p className="text-xs text-[#F6F1E9]/65">No PAID orders for this period yet.</p>
                ) : (
                  Object.entries(scopedPrepTotals).map(([ingredient, amount]) => {
                    const isGrams = ingredient.includes("(g)");
                    return (
                      <div
                        key={ingredient}
                        className="flex items-center justify-between rounded-xl bg-[#1F1D1B] px-3.5 py-2.5 text-sm"
                      >
                        <span>{ingredient.replace(" (g)", "")}</span>
                        <span className="font-bold tabular-nums text-[#E2B660]">
                          {isGrams ? `${(amount / 1000).toFixed(2)} kg` : `${amount}×`}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="border-t border-[#F6F1E9]/10 pt-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                  <Package className="h-4 w-4" /> Packaging Pick-List
                </p>
                <div className="space-y-1.5">
                  {Object.entries(scopedPackagingCounts).map(([vessel, count]) => (
                    <div
                      key={vessel}
                      className="flex justify-between rounded-lg bg-[#1F1D1B] px-3 py-2 text-xs"
                    >
                      <span>{vessel}</span>
                      <strong className="tabular-nums">{count}×</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <h2 className="text-lg font-extrabold">Pickup Queue & Calgary Route</h2>
              <div className="space-y-2.5">
                {curbsideOrders.map((order) => (
                  <div
                    key={order.id}
                    className={`rounded-xl border p-3.5 ${
                      order.curbside_arrived
                        ? "border-[#E2B660] bg-[#E2B660] text-[#1F1D1B]"
                        : "border-[#F6F1E9]/10 bg-[#1F1D1B]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>
                        {order.bag_number} • {order.pickup_slot_label}
                      </span>
                      <span>
                        {order.curbside_arrived ? "CAR OUTSIDE NOW!" : order.kitchen_status}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold">
                      {order.customer_name} • {order.customer_phone}
                    </p>
                  </div>
                ))}
              </div>
              {deliveryOrders.length > 0 && (
                <div className="space-y-2 border-t border-[#F6F1E9]/10 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                    Delivery Stops ({deliveryOrders.length})
                  </p>
                  {deliveryOrders.map((o, i) => (
                    <div key={o.id} className="rounded-xl bg-[#1F1D1B] p-3 text-xs">
                      <p className="font-bold text-[#E2B660]">
                        Stop #{i + 1} • {o.delivery_zone} • {o.bag_number}
                      </p>
                      <p className="font-semibold">{o.customer_name}</p>
                      <p className="text-[#F6F1E9]/75">
                        {o.delivery_address} ({o.postal_code}) • {o.customer_phone}
                      </p>
                    </div>
                  ))}
                  <a
                    href={googleMapsRouteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E2B660] py-3 text-xs font-bold text-[#1F1D1B]"
                  >
                    <Navigation className="h-4 w-4" /> Open Multi-Stop Google Maps Route
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 6: CUSTOMERS CRM, WAITLIST & BACKUP
           ========================================================= */}
        {tab === "customers" && (
          <div className="space-y-6">
            {/* Customer CRM Table */}
            <div className="space-y-3 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <h2 className="text-lg font-extrabold">
                Customer CRM — All-Time Repeat Buyers ({data.customers.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {data.customers.map((c) => (
                  <div
                    key={c.email + c.phone}
                    className="flex items-center justify-between rounded-xl bg-[#1F1D1B] p-3.5 text-xs"
                  >
                    <div>
                      <p className="text-sm font-bold">{c.name}</p>
                      <p className="text-[#F6F1E9]/70">
                        {c.phone} • {c.email}
                      </p>
                      <p className="mt-0.5 text-[#F6F1E9]/55">
                        Last order: {formatReadableDate(c.lastOrderDate)}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-sm font-extrabold text-[#E2B660]">
                        ${c.lifetimeValue.toFixed(2)}
                      </p>
                      <p className="text-[#F6F1E9]/75">{c.totalOrders} order(s)</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Waitlist + 1-Click VIP Email Blast */}
              <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-extrabold">
                    VIP Email &amp; Waitlist ({data.waitlist.length})
                  </h3>
                  <button
                    type="button"
                    onClick={exportWaitlistCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2B660]/40 bg-[#1F1D1B] px-3 py-1.5 text-xs font-bold text-[#E2B660] hover:bg-[#E2B660]/15"
                  >
                    <Download className="h-3.5 w-3.5" /> Export VIP CSV
                  </button>
                </div>

                {/* 1-CLICK VIP EMAIL BLAST PANEL (RESEND) */}
                <div className="space-y-3 rounded-2xl border border-[#E2B660]/35 bg-[#1F1D1B] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                      <Mail className="h-3.5 w-3.5" />
                      1-Click VIP Email Blast (orders@nasims.ca)
                    </p>
                    <span className="text-[11px] font-semibold text-[#F6F1E9]/70">
                      {
                        data.waitlist.filter(
                          (w) =>
                            w.status === "ACTIVE" &&
                            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((w.email || "").trim())
                        ).length
                      }{" "}
                      active emails
                    </span>
                  </div>

                  {/* Private 1-Hour Early Access VIP Link */}
                  {data.vipAccessUrl && (
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F6F1E9]/10 bg-[#2B3529] px-3 py-2 text-[11px]">
                      <span className="font-bold text-[#E2B660]">Private VIP Link (1 Hr Early):</span>
                      <code className="flex-1 truncate text-[#F6F1E9]/85">{data.vipAccessUrl}</code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(data.vipAccessUrl || "");
                          setVipUrlCopied(true);
                          setTimeout(() => setVipUrlCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#1F1D1B] px-2.5 py-1 font-bold text-[#E2B660] hover:bg-[#E2B660] hover:text-[#1F1D1B]"
                      >
                        <Copy className="h-3 w-3" />
                        {vipUrlCopied ? "Copied!" : "Copy"}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                    {(
                      [
                        { id: "MENU_PREVIEW", label: "Tue 6 PM Menu Preview" },
                        { id: "VIP_EARLY_ACCESS", label: "Wed 11 AM VIP Open" },
                        { id: "CUSTOM", label: "Custom Note" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setBlastMode(m.id)}
                        className={`rounded-xl px-2.5 py-2 text-[11px] font-bold transition ${
                          blastMode === m.id
                            ? "bg-[#E2B660] text-[#1F1D1B]"
                            : "border border-[#F6F1E9]/15 bg-[#2B3529] text-[#F6F1E9]/80 hover:border-[#E2B660]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    placeholder="Optional custom subject (leave blank for automatic subject)"
                    value={blastSubject}
                    onChange={(e) => setBlastSubject(e.target.value)}
                    className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-3 py-2 text-xs outline-none focus:border-[#E2B660]"
                  />
                  <textarea
                    rows={2}
                    placeholder={
                      blastMode === "CUSTOM"
                        ? "Write your VIP announcement message here..."
                        : "Optional personal note from Mom, Dad & Aidin (added above the menu)..."
                    }
                    value={blastMessage}
                    onChange={(e) => setBlastMessage(e.target.value)}
                    className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-3 py-2 text-xs outline-none focus:border-[#E2B660]"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || !data.emailConfigured}
                      onClick={() => handleSendVipBlast(true)}
                      className="flex-1 rounded-xl border border-[#E2B660]/45 bg-[#2B3529] px-3 py-2.5 text-xs font-bold text-[#E2B660] hover:bg-[#E2B660]/15 disabled:opacity-50"
                    >
                      Send Test to My Inbox First
                    </button>
                    <button
                      type="button"
                      disabled={busy || !data.emailConfigured}
                      onClick={() => handleSendVipBlast(false)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C85A32] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#A94724] disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Send Blast to All VIPs
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      {
                        action: "ADD_WAITLIST_ENTRY",
                        subscriber: {
                          first_name: newWlName,
                          phone_e164: newWlPhone,
                          email: newWlEmail,
                          preferred_zone: newWlZone,
                        },
                      },
                      "Added VIP subscriber"
                    ).then((ok) => {
                      if (ok) {
                        setNewWlName("");
                        setNewWlPhone("");
                        setNewWlEmail("");
                      }
                    });
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  <input
                    type="text"
                    placeholder="First Name"
                    value={newWlName}
                    onChange={(e) => setNewWlName(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Phone"
                    value={newWlPhone}
                    onChange={(e) => setNewWlPhone(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email"
                    value={newWlEmail}
                    onChange={(e) => setNewWlEmail(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newWlZone}
                      onChange={(e) => setNewWlZone(e.target.value)}
                      className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-2.5 py-2 text-xs outline-none"
                    >
                      <option value="NW">NW</option>
                      <option value="CENTRAL">Central</option>
                      <option value="SW">SW</option>
                      <option value="NE">NE</option>
                      <option value="SE">SE</option>
                    </select>
                    <button
                      type="submit"
                      className="flex-1 rounded-xl bg-[#C85A32] px-3 py-2 text-xs font-bold text-white"
                    >
                      + Add VIP
                    </button>
                  </div>
                </form>
                <div className="space-y-2">
                  {data.waitlist.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between rounded-xl bg-[#1F1D1B] px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold">
                          VIP #{w.vip_number} {w.first_name ? `— ${w.first_name}` : ""}
                        </p>
                        <p className="text-[#F6F1E9]/70">
                          {w.phone_e164} • {w.email} ({w.preferred_zone})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "DELETE_WAITLIST_ENTRY", id: w.id },
                            "Removed subscriber"
                          )
                        }
                        className="rounded-lg border border-[#C85A32]/40 p-1.5 text-[#C85A32]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Backup & Restore */}
              <div className="space-y-4 rounded-2xl border border-[#E2B660]/30 bg-[#2B3529] p-5">
                <div className="flex items-center gap-2 text-[#E2B660]">
                  <Database className="h-5 w-5" />
                  <h3 className="text-lg font-extrabold text-[#F6F1E9]">
                    Permanent Cloud Storage & Backups
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-[#F6F1E9]/80">
                  Every week’s drop schedule, orders, menu, and customers are permanently saved in
                  Private Vercel Blob Storage (S3-backed, 99.999999999% durability). Archiving a
                  week also writes a separate immutable file (`nasims/archives/drop-XX.json`).
                </p>
                <div className="rounded-xl bg-[#1F1D1B] p-3 text-xs">
                  <p className="font-bold">
                    Automated Emails (Waitlist + Order Receipts + Owner Alerts):{" "}
                    <span
                      className={
                        data.emailConfigured ? "text-emerald-300" : "text-[#E2B660]"
                      }
                    >
                      {data.emailConfigured
                        ? "ACTIVE (Resend Connected)"
                        : "Ready — Add RESEND_API_KEY in Vercel Env Vars"}
                    </span>
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={exportOrdersCsv}
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#E2B660] py-3 text-xs font-bold text-[#1F1D1B]"
                  >
                    <Download className="h-4 w-4" /> Export Period CSV
                  </button>
                  <button
                    type="button"
                    onClick={exportJsonBackup}
                    className="flex items-center justify-center gap-2 rounded-xl border border-[#F6F1E9]/20 bg-[#1F1D1B] py-3 text-xs font-bold"
                  >
                    <Download className="h-4 w-4 text-[#E2B660]" /> Full JSON Backup
                  </button>
                </div>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#F6F1E9]/25 bg-[#1F1D1B]/60 py-4 text-xs font-semibold hover:border-[#E2B660]">
                  <Upload className="h-4 w-4 text-[#E2B660]" /> Restore from JSON Backup File
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                </label>

                <div className="border-t border-[#F6F1E9]/10 pt-4">
                  <p className="text-xs font-bold text-[#C85A32]">
                    Ready to Go Live? Clear Sample / Demo Data
                  </p>
                  <p className="mt-1 text-[11px] text-[#F6F1E9]/70">
                    Wipes all sample orders, sample waitlist entries, and resets sold/slot counts
                    to 0 while keeping your menu & drop calendar intact.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          "Wipe all demo orders, demo waitlist entries, and reset sold counts to 0? (Your menu and calendar stay intact!)"
                        )
                      ) {
                        runAction(
                          { action: "RESET_TO_CLEAN_PRODUCTION" },
                          "Cleared all demo data — you are 100% clean for real customers!"
                        );
                      }
                    }}
                    className="mt-2.5 w-full rounded-xl border border-[#C85A32] bg-[#C85A32]/15 py-2.5 text-xs font-bold text-[#F6F1E9] hover:bg-[#C85A32]"
                  >
                    Wipe Demo Data & Start Fresh (0 Orders)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* EDIT DROP CALENDAR & SETTINGS MODAL */}
      {editingDrop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditDropSubmit}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-4 rounded-3xl border border-[#F6F1E9]/15 bg-[#2B3529] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#E2B660]">
                Edit Calendar & Settings — Batch #{String(editingDrop.drop_number).padStart(2, "0")}
              </h3>
              <button type="button" onClick={() => setEditingDrop(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Batch Title</label>
                <input
                  type="text"
                  required
                  value={editingDrop.title}
                  onChange={(e) => setEditingDrop({ ...editingDrop, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Status</label>
                <select
                  value={editingDrop.status}
                  onChange={(e) =>
                    setEditingDrop({ ...editingDrop, status: e.target.value as DropStatus })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                >
                  <option value="LIVE">LIVE</option>
                  <option value="WAITLIST">WAITLIST</option>
                  <option value="SOLD_OUT">SOLD_OUT</option>
                  <option value="CLOSED">CLOSED</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Order Window Opens (Wed)</label>
                <input
                  type="datetime-local"
                  value={toDatetimeLocal(editingDrop.drop_opens_at)}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      drop_opens_at: fromDatetimeLocal(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Order Window Closes (Fri)</label>
                <input
                  type="datetime-local"
                  value={toDatetimeLocal(editingDrop.drop_closes_at)}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      drop_closes_at: fromDatetimeLocal(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Saturday Service Start</label>
                <input
                  type="datetime-local"
                  value={toDatetimeLocal(editingDrop.service_date)}
                  onChange={(e) => {
                    const iso = fromDatetimeLocal(e.target.value);
                    setEditingDrop({
                      ...editingDrop,
                      service_date: iso,
                      service_date_label: nextSaturdayLabel(iso),
                    });
                  }}
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Display Date Label</label>
                <input
                  type="text"
                  value={editingDrop.service_date_label}
                  onChange={(e) =>
                    setEditingDrop({ ...editingDrop, service_date_label: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold">Pickup Location Label</label>
              <input
                type="text"
                value={editingDrop.pickup_location_label}
                onChange={(e) =>
                  setEditingDrop({ ...editingDrop, pickup_location_label: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div>
                <label className="text-xs font-semibold text-[#E2B660]">Weekly Box Cap</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={editingDrop.weekly_box_cap || 60}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      weekly_box_cap: Math.max(1, Number(e.target.value)),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#E2B660]/40 bg-[#1F1D1B] px-3 py-2 text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Max / Order</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={editingDrop.max_boxes_per_order || 4}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      max_boxes_per_order: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Delivery Cap</label>
                <input
                  type="number"
                  min={0}
                  value={editingDrop.max_delivery_stops}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      max_delivery_stops: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Delivery Fee ($)</label>
                <input
                  type="number"
                  min={0}
                  value={editingDrop.flat_delivery_fee}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      flat_delivery_fee: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Free Over ($)</label>
                <input
                  type="number"
                  min={0}
                  value={editingDrop.free_delivery_threshold}
                  onChange={(e) =>
                    setEditingDrop({
                      ...editingDrop,
                      free_delivery_threshold: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDrop(null)}
                className="rounded-xl border border-[#F6F1E9]/15 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2B660] px-5 py-2 text-xs font-bold text-[#1F1D1B]"
              >
                <Save className="h-3.5 w-3.5" /> Save Calendar Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT ORDER MODAL */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditOrderSubmit}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#F6F1E9]/15 bg-[#2B3529] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#E2B660]">
                Edit Order {editingOrder.order_number}
              </h3>
              <button type="button" onClick={() => setEditingOrder(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={editingOrder.customer_name}
                onChange={(e) =>
                  setEditingOrder({ ...editingOrder, customer_name: e.target.value })
                }
                className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              />
              <input
                type="tel"
                required
                value={editingOrder.customer_phone}
                onChange={(e) =>
                  setEditingOrder({ ...editingOrder, customer_phone: e.target.value })
                }
                className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={editingOrder.payment_status}
                onChange={(e) =>
                  setEditingOrder({
                    ...editingOrder,
                    payment_status: e.target.value as PaymentStatus,
                  })
                }
                className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={editingOrder.kitchen_status}
                onChange={(e) =>
                  setEditingOrder({
                    ...editingOrder,
                    kitchen_status: e.target.value as KitchenStatus,
                  })
                }
                className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              >
                {KITCHEN_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Notes"
              value={editingOrder.customer_notes || ""}
              onChange={(e) =>
                setEditingOrder({ ...editingOrder, customer_notes: e.target.value })
              }
              className="w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="rounded-xl border border-[#F6F1E9]/15 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2B660] px-5 py-2 text-xs font-bold text-[#1F1D1B]"
              >
                <Save className="h-3.5 w-3.5" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
