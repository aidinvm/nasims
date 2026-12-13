"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChefHat,
  Database,
  Download,
  Edit3,
  LogOut,
  Navigation,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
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

interface AdminSnapshot {
  storageMode: "VERCEL_BLOB_PRIVATE" | "LOCAL_FILE";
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
  telemetry: {
    grossRevenue: number;
    aov: number;
    aovTarget: number;
    paidOrderCount: number;
    totalOrderCount: number;
    totalProteinKg: number;
    remainingMainBoxes: number;
  };
  prepTotals: Record<string, number>;
  packagingCounts: Record<string, number>;
}

type AdminTab = "orders" | "menu" | "drop" | "kitchen" | "waitlist";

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
  { label: "Steak Frites", url: "/images/nsm-01-steak-frites.jpg" },
  { label: "Kabab Bowl", url: "/images/nsm-02-kabab-bowl.jpg" },
  { label: "Square Pan Pie", url: "/images/nsm-03-sourdough-pie.jpg" },
  { label: "Pasta Tray", url: "/images/nsm-04-pasta-tray.jpg" },
  { label: "Philly Melt", url: "/images/nsm-05-philly-melt.jpg" },
  { label: "Tiramisu", url: "/images/nsm-06-tiramisu.jpg" },
  { label: "Flatbread Twin", url: "/images/nsm-07-sourdough-twin.jpg" },
  { label: "Protein Cup", url: "/images/nsm-08-protein-cup.jpg" },
];

export function AdminDashboard() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [tab, setTab] = useState<AdminTab>("orders");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  // Orders filters & forms
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [showAddOrder, setShowAddOrder] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  // Manual Order Form state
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

  // Menu Form state (Add or Edit)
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
  const [mCalories, setMCalories] = useState(1100);
  const [mServings, setMServings] = useState(2);
  const [mVessel, setMVessel] = useState("Vented Heat-Retaining Box");
  const [mImage, setMImage] = useState("/images/nsm-01-steak-frites.jpg");
  const [mDesc, setMDesc] = useState("");
  const [mReheat, setMReheat] = useState("");
  const [mActive, setMActive] = useState(true);
  const [mProteinChoices, setMProteinChoices] = useState(false);

  // Drop config form state
  const [dropForm, setDropForm] = useState<DropConfig | null>(null);
  const [newSlotLabel, setNewSlotLabel] = useState("");
  const [newSlotTier, setNewSlotTier] = useState<"KITCHEN_PICKUP" | "VIP_NW_EXPRESS">(
    "KITCHEN_PICKUP"
  );
  const [newSlotCap, setNewSlotCap] = useState(10);

  // Waitlist add form
  const [newWlName, setNewWlName] = useState("");
  const [newWlPhone, setNewWlPhone] = useState("");
  const [newWlEmail, setNewWlEmail] = useState("");
  const [newWlZone, setNewWlZone] = useState("NW");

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
      setDropForm(snap.drop);
      if (!newOrdSlotId && snap.slots[0]) {
        setNewOrdSlotId(snap.slots[0].id);
      }
    }
  }, [newOrdSlotId]);

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  async function runAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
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
      setDropForm(json.drop);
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
    setMCalories(1100);
    setMServings(2);
    setMVessel("Vented Heat-Retaining Box");
    setMImage("/images/nsm-01-steak-frites.jpg");
    setMDesc("");
    setMReheat("Warm gently in a 400°F oven for 4–5 minutes.");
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
    setMServings(item.servings_per_box);
    setMVessel(item.vessel_label);
    setMImage(item.image_url);
    setMDesc(item.description);
    setMReheat(item.reheating_instructions);
    setMActive(item.is_active);
    setMProteinChoices(Boolean(item.protein_choices?.length));
    setMenuFormOpen(true);
  }

  async function handleMenuFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    const itemPayload = {
      id: editingMenuId || undefined,
      sku: mSku,
      name: mName,
      tagline: mTagline,
      category: mCategory,
      base_price: Number(mPrice),
      initial_cap: Number(mCap),
      sold_qty: Number(mSold),
      protein_grams: Number(mProtein),
      carbs_grams: Number(mCarbs),
      fat_grams: Number(mFat),
      calories: Number(mCalories),
      servings_per_box: Number(mServings),
      vessel_label: mVessel,
      image_url: mImage,
      description: mDesc,
      reheating_instructions: mReheat,
      is_active: mActive,
      enable_protein_choices: mProteinChoices,
    };

    const ok = await runAction(
      {
        action: editingMenuId ? "UPDATE_MENU_ITEM" : "CREATE_MENU_ITEM",
        item: itemPayload,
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
          pickup_slot_id:
            newOrdFulfillment !== "ZONE_DELIVERY" ? newOrdSlotId : undefined,
          delivery_address:
            newOrdFulfillment === "ZONE_DELIVERY" ? newOrdAddress : undefined,
          postal_code:
            newOrdFulfillment === "ZONE_DELIVERY" ? newOrdPostal : undefined,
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
    if (!data) return;
    const header = [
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
    const rows = data.orders.map((o) => [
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
    a.download = `nasims-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJsonBackup() {
    if (!data) return;
    const snapshot = {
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
    a.download = `nasims-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!window.confirm("Restore this backup? Current live data will be replaced.")) return;
      await runAction({ action: "IMPORT_BACKUP", snapshot: parsed }, "Backup restored cleanly!");
    } catch {
      showToast("Could not parse backup JSON file.", "err");
    } finally {
      e.target.value = "";
    }
  }

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderSearch.trim().toLowerCase();
    return data.orders.filter((o) => {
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
  }, [data, orderSearch, orderStatusFilter]);

  const deliveryOrders = useMemo(() => {
    if (!data) return [];
    const zoneOrder: Record<string, number> = { NW: 1, NE: 2, CENTRAL: 3, SW: 4, SE: 5 };
    return data.orders
      .filter((o) => o.fulfillment_type === "ZONE_DELIVERY" && o.payment_status === "PAID")
      .sort(
        (a, b) =>
          (zoneOrder[a.delivery_zone || "CENTRAL"] || 9) -
          (zoneOrder[b.delivery_zone || "CENTRAL"] || 9)
      );
  }, [data]);

  const curbsideOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter(
      (o) => o.fulfillment_type !== "ZONE_DELIVERY" && o.payment_status === "PAID"
    );
  }, [data]);

  const googleMapsRouteUrl = useMemo(() => {
    if (!deliveryOrders.length) return "#";
    const origin = encodeURIComponent("16 Ave NW & Centre St N, Calgary, AB");
    const stops = deliveryOrders
      .map((o) => encodeURIComponent(`${o.delivery_address}, Calgary, AB`))
      .join("/");
    return `https://www.google.com/maps/dir/${origin}/${stops}`;
  }, [deliveryOrders]);

  if (!data || !dropForm) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#1F1D1B] text-[#F6F1E9]">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#E2B660]">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading Nasim’s Operations Dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1F1D1B] text-[#F6F1E9]">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-[#F6F1E9]/10 bg-[#2B3529]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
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
              width={96}
              height={30}
              className="h-6 w-auto"
            />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
              <Database className="h-3 w-3" />
              {data.storageMode === "VERCEL_BLOB_PRIVATE"
                ? "Private Cloud DB Connected"
                : "Local File DB"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportOrdersCsv}
              className="hidden items-center gap-1.5 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 px-3 py-2 text-xs font-semibold text-[#F6F1E9] hover:border-[#E2B660] sm:inline-flex"
            >
              <Download className="h-3.5 w-3.5 text-[#E2B660]" />
              Orders CSV
            </button>
            <button
              type="button"
              onClick={loadSnapshot}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 text-[#F6F1E9] hover:border-[#E2B660]"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/50 px-3 text-xs font-semibold text-[#F6F1E9] hover:border-[#C85A32] hover:text-[#C85A32]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* 5 CLEAN TABS */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {(
            [
              { id: "orders", label: `Orders (${data.orders.length})`, icon: ShoppingBag },
              { id: "menu", label: `Menu (${data.menu.length})`, icon: UtensilsCrossed },
              { id: "drop", label: "Drop & Slots", icon: Settings },
              { id: "kitchen", label: "Kitchen & Routes", icon: ChefHat },
              { id: "waitlist", label: `Waitlist & Backup (${data.waitlist.length})`, icon: Bell },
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

      {/* TOAST */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-2xl ${
            toast.type === "err"
              ? "border-[#C85A32] bg-[#3B1D15] text-[#F6F1E9]"
              : "border-[#E2B660] bg-[#2B3529] text-[#F6F1E9]"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 text-[#E2B660]" />
          {toast.msg}
        </div>
      )}

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* LIVE KPI STRIP */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Paid Revenue (CAD)</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#E2B660]">
              ${data.telemetry.grossRevenue.toFixed(2)}
            </p>
            <p className="text-xs text-[#F6F1E9]/70">
              {data.telemetry.paidOrderCount} paid / {data.telemetry.totalOrderCount} total orders
            </p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Average Order Value</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              ${data.telemetry.aov.toFixed(2)}
            </p>
            <p className="text-xs text-[#E2B660]">Target: ${data.telemetry.aovTarget}+ CAD</p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Remaining Main Boxes</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">
              {data.telemetry.remainingMainBoxes}
            </p>
            <p className="text-xs text-[#F6F1E9]/70">Batch status: {data.drop.status}</p>
          </div>
          <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-4">
            <p className="text-xs font-semibold text-[#F6F1E9]/65">Total Protein Ordered</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#C85A32]">
              {data.telemetry.totalProteinKg} kg
            </p>
            <p className="text-xs text-[#F6F1E9]/70">{data.waitlist.length} VIP waitlist members</p>
          </div>
        </div>

        {/* =========================================================
            TAB 1: ORDERS MANAGER (FULL FORM CRUD)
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
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-3 py-2.5 text-xs font-bold text-[#F6F1E9] outline-none focus:border-[#E2B660]"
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
                className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#A94724]"
              >
                <Plus className="h-4 w-4" />
                {showAddOrder ? "Close Form" : "Add Manual Order"}
              </button>
            </div>

            {/* ADD MANUAL ORDER FORM */}
            {showAddOrder && (
              <form
                onSubmit={handleManualOrderSubmit}
                className="rounded-2xl border border-[#E2B660]/40 bg-[#2B3529] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#E2B660]">
                    Create Manual Order (Phone / Walk-In / VIP)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddOrder(false)}
                    className="text-[#F6F1E9]/60 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newOrdName}
                      onChange={(e) => setNewOrdName(e.target.value)}
                      placeholder="Alex Smith"
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      required
                      value={newOrdPhone}
                      onChange={(e) => setNewOrdPhone(e.target.value)}
                      placeholder="+14035550199"
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Email
                    </label>
                    <input
                      type="email"
                      value={newOrdEmail}
                      onChange={(e) => setNewOrdEmail(e.target.value)}
                      placeholder="customer@email.ca"
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Dish *</label>
                    <select
                      value={newOrdSku}
                      onChange={(e) => setNewOrdSku(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    >
                      {data.menu.map((m) => (
                        <option key={m.id} value={m.sku}>
                          {m.sku} — {m.name} (${m.base_price})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Qty</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={newOrdQty}
                      onChange={(e) => setNewOrdQty(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Protein Choice (optional)
                    </label>
                    <select
                      value={newOrdProtein}
                      onChange={(e) => setNewOrdProtein(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    >
                      <option value="">Default / N/A</option>
                      <option value="Beef & Chicken">Beef & Chicken</option>
                      <option value="Beef">Beef</option>
                      <option value="Chicken">Chicken</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Handoff Mode
                    </label>
                    <select
                      value={newOrdFulfillment}
                      onChange={(e) =>
                        setNewOrdFulfillment(e.target.value as FulfillmentType)
                      }
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    >
                      <option value="KITCHEN_PICKUP">Saturday Kitchen Pickup</option>
                      <option value="VIP_NW_PICKUP">NW VIP Express Pickup</option>
                      <option value="ZONE_DELIVERY">Calgary Zone Delivery</option>
                    </select>
                  </div>

                  {newOrdFulfillment !== "ZONE_DELIVERY" ? (
                    <div>
                      <label className="text-xs font-semibold text-[#F6F1E9]/80">
                        Pickup Slot
                      </label>
                      <select
                        value={newOrdSlotId}
                        onChange={(e) => setNewOrdSlotId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                      >
                        {data.slots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label} ({s.booked_count}/{s.max_capacity})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="text-xs font-semibold text-[#F6F1E9]/80">
                          Street Address
                        </label>
                        <input
                          type="text"
                          required
                          value={newOrdAddress}
                          onChange={(e) => setNewOrdAddress(e.target.value)}
                          placeholder="1420 Kensington Rd NW"
                          className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-[#F6F1E9]/80">
                          Postal Code
                        </label>
                        <input
                          type="text"
                          required
                          value={newOrdPostal}
                          onChange={(e) => setNewOrdPostal(e.target.value)}
                          placeholder="T2N 1N4"
                          className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm uppercase outline-none focus:border-[#E2B660]"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Payment Status
                    </label>
                    <select
                      value={newOrdPayStatus}
                      onChange={(e) =>
                        setNewOrdPayStatus(e.target.value as PaymentStatus)
                      }
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    >
                      {PAYMENT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">Notes</label>
                  <input
                    type="text"
                    value={newOrdNotes}
                    onChange={(e) => setNewOrdNotes(e.target.value)}
                    placeholder="Optional allergy note or payment method note"
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                >
                  <Save className="h-4 w-4" />
                  Save Order to Database
                </button>
              </form>
            )}

            {/* ORDERS LIST */}
            <div className="space-y-3">
              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-8 text-center text-sm text-[#F6F1E9]/65">
                  No orders match your filter.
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
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] ${
                              order.payment_status === "PAID"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : order.payment_status === "REFUNDED"
                                ? "bg-[#C85A32]/25 text-[#F6F1E9]"
                                : "bg-[#E2B660]/20 text-[#E2B660]"
                            }`}
                          >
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
                          Subtotal ${order.subtotal.toFixed(2)} + Delivery $
                          {order.delivery_fee.toFixed(2)} + 5% GST ${order.gst_amount.toFixed(2)} ={" "}
                          <strong className="text-[#E2B660]">
                            ${order.total_paid.toFixed(2)} CAD
                          </strong>
                          {order.customer_notes ? ` • Note: ${order.customer_notes}` : ""}
                        </p>
                      </div>

                      {/* Quick Inline Controls */}
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Kitchen Status"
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
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete order ${order.order_number} for ${order.customer_name}? This will restore its inventory & slot count.`
                              )
                            ) {
                              runAction(
                                { action: "DELETE_ORDER", orderId: order.id },
                                `Deleted ${order.order_number} and restored stock`
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-[#C85A32]/50 bg-[#1F1D1B] px-3 py-2 text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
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
            TAB 2: MENU MANAGER (FULL FORM CRUD)
           ========================================================= */}
        {tab === "menu" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">Menu & Inventory Manager</h2>
                <p className="text-xs text-[#F6F1E9]/70">
                  Add, edit, hide, mark sold out, or delete any menu dish. Changes go live
                  immediately on nasims.ca.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewMenuForm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#A94724]"
              >
                <Plus className="h-4 w-4" />
                Add New Dish
              </button>
            </div>

            {/* ADD / EDIT MENU ITEM FORM */}
            {menuFormOpen && (
              <form
                onSubmit={handleMenuFormSubmit}
                className="rounded-2xl border border-[#E2B660]/40 bg-[#2B3529] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#E2B660]">
                    {editingMenuId ? `Edit Menu Item (${mSku})` : "Add New Menu Dish"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMenuFormOpen(false)}
                    className="text-[#F6F1E9]/60 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">SKU *</label>
                    <input
                      type="text"
                      required
                      value={mSku}
                      onChange={(e) => setMSku(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm uppercase outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Dish Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={mName}
                      onChange={(e) => setMName(e.target.value)}
                      placeholder="e.g. Charred Lamb Protein Bowl"
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Category *
                    </label>
                    <select
                      value={mCategory}
                      onChange={(e) => setMCategory(e.target.value as MenuCategory)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    >
                      <option value="MAIN_BOX">2-Person Main Box</option>
                      <option value="ADD_ON">Bread / Extra Protein</option>
                      <option value="DESSERT">Dessert</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Tagline</label>
                    <input
                      type="text"
                      value={mTagline}
                      onChange={(e) => setMTagline(e.target.value)}
                      placeholder="Short punchy subtitle"
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Packaging Vessel
                    </label>
                    <input
                      type="text"
                      value={mVessel}
                      onChange={(e) => setMVessel(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Price ($)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={1}
                      required
                      value={mPrice}
                      onChange={(e) => setMPrice(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Batch Cap</label>
                    <input
                      type="number"
                      min={0}
                      value={mCap}
                      onChange={(e) => setMCap(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Sold Qty</label>
                    <input
                      type="number"
                      min={0}
                      value={mSold}
                      onChange={(e) => setMSold(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Protein (g)</label>
                    <input
                      type="number"
                      min={0}
                      value={mProtein}
                      onChange={(e) => setMProtein(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Carbs (g)</label>
                    <input
                      type="number"
                      min={0}
                      value={mCarbs}
                      onChange={(e) => setMCarbs(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Fat (g)</label>
                    <input
                      type="number"
                      min={0}
                      value={mFat}
                      onChange={(e) => setMFat(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">Calories</label>
                    <input
                      type="number"
                      min={0}
                      value={mCalories}
                      onChange={(e) => setMCalories(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={mDesc}
                    onChange={(e) => setMDesc(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Image Path / URL
                    </label>
                    <input
                      type="text"
                      value={mImage}
                      onChange={(e) => setMImage(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {IMAGE_PRESETS.map((p) => (
                        <button
                          key={p.url}
                          type="button"
                          onClick={() => setMImage(p.url)}
                          className="rounded bg-[#1F1D1B] px-2 py-0.5 text-[10px] text-[#E2B660] hover:bg-[#3D4A3A]"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#F6F1E9]/80">
                      Reheating Instructions
                    </label>
                    <textarea
                      rows={2}
                      value={mReheat}
                      onChange={(e) => setMReheat(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none focus:border-[#E2B660]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 text-xs font-semibold">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={mProteinChoices}
                      onChange={(e) => setMProteinChoices(e.target.checked)}
                      className="h-4 w-4 accent-[#E2B660]"
                    />
                    Enable Beef / Chicken / Beef & Chicken selector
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

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                  >
                    <Save className="h-4 w-4" />
                    {editingMenuId ? "Save Dish Changes" : "Add Dish to Menu"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuFormOpen(false)}
                    className="rounded-xl border border-[#F6F1E9]/15 px-4 py-2.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* MENU CARDS */}
            <div className="grid gap-4 md:grid-cols-2">
              {data.menu.map((item) => {
                const soldOut = item.sold_qty >= item.initial_cap;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border bg-[#2B3529] p-4 ${
                      item.is_active ? "border-[#F6F1E9]/10" : "border-[#C85A32]/40 opacity-70"
                    }`}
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
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-bold text-[#E2B660]">{item.sku}</span>
                          <span className="text-[#F6F1E9]/60">{item.category}</span>
                          {!item.is_active && (
                            <span className="rounded bg-[#C85A32]/25 px-1.5 py-0.5 text-[10px] font-bold">
                              HIDDEN
                            </span>
                          )}
                        </div>
                        <h3 className="truncate text-base font-bold">{item.name}</h3>
                        <p className="mt-0.5 text-xs tabular-nums text-[#F6F1E9]/80">
                          ${item.base_price} CAD • {item.protein_grams}g Protein • Sold{" "}
                          <strong>
                            {item.sold_qty}/{item.initial_cap}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditMenuForm(item)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold hover:border-[#E2B660]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Form
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "TOGGLE_SKU_SOLDOUT", id: item.id },
                            soldOut
                              ? `Restocked ${item.name}`
                              : `Marked ${item.name} SOLD OUT`
                          )
                        }
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                          soldOut
                            ? "bg-[#E2B660] text-[#1F1D1B]"
                            : "bg-[#C85A32] text-white"
                        }`}
                      >
                        {soldOut ? "Restock (+5)" : "Mark Sold Out"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Permanently remove "${item.name}" from the menu?`
                            )
                          ) {
                            runAction(
                              { action: "DELETE_MENU_ITEM", id: item.id },
                              `Deleted ${item.name}`
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#C85A32]/40 bg-[#1F1D1B] px-3 py-1.5 text-xs font-semibold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 3: DROP SETTINGS & PICKUP SLOTS FORM
           ========================================================= */}
        {tab === "drop" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Drop Settings Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(
                  { action: "UPDATE_DROP_CONFIG", drop: dropForm },
                  "Saved live drop settings!"
                );
              }}
              className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5"
            >
              <h2 className="text-lg font-extrabold">Weekly Drop Configuration</h2>

              <div>
                <label className="text-xs font-semibold text-[#F6F1E9]/80">
                  Batch Title
                </label>
                <input
                  type="text"
                  value={dropForm.title}
                  onChange={(e) => setDropForm({ ...dropForm, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2.5 text-sm outline-none focus:border-[#E2B660]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Storefront Status
                  </label>
                  <select
                    value={dropForm.status}
                    onChange={(e) =>
                      setDropForm({ ...dropForm, status: e.target.value as DropStatus })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2.5 text-sm font-bold text-[#E2B660] outline-none"
                  >
                    <option value="LIVE">LIVE (Accepting Orders)</option>
                    <option value="WAITLIST">WAITLIST (Countdown Only)</option>
                    <option value="SOLD_OUT">SOLD_OUT</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Saturday Service Date Label
                  </label>
                  <input
                    type="text"
                    value={dropForm.service_date_label}
                    onChange={(e) =>
                      setDropForm({ ...dropForm, service_date_label: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2.5 text-sm outline-none focus:border-[#E2B660]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#F6F1E9]/80">
                  Pickup Location Label
                </label>
                <input
                  type="text"
                  value={dropForm.pickup_location_label}
                  onChange={(e) =>
                    setDropForm({ ...dropForm, pickup_location_label: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2.5 text-sm outline-none focus:border-[#E2B660]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Max Delivery Stops
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dropForm.max_delivery_stops}
                    onChange={(e) =>
                      setDropForm({
                        ...dropForm,
                        max_delivery_stops: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Delivery Fee ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dropForm.flat_delivery_fee}
                    onChange={(e) =>
                      setDropForm({
                        ...dropForm,
                        flat_delivery_fee: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#F6F1E9]/80">
                    Free Delivery Over ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dropForm.free_delivery_threshold}
                    onChange={(e) =>
                      setDropForm({
                        ...dropForm,
                        free_delivery_threshold: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-2.5 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                >
                  <Save className="h-4 w-4" />
                  Save Drop Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Start next week's batch? This resets sold quantities & slot bookings to 0 and sets status to WAITLIST."
                      )
                    ) {
                      runAction(
                        { action: "CLONE_NEXT_DROP" },
                        "Rolled over to next week's batch!"
                      );
                    }
                  }}
                  className="rounded-xl border border-[#C85A32] px-4 py-2.5 text-xs font-bold text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                >
                  Reset & Start Next Week’s Batch
                </button>
              </div>
            </form>

            {/* Pickup Slots CRUD */}
            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <h2 className="text-lg font-extrabold">Saturday Afternoon Pickup Slots</h2>

              <div className="space-y-2">
                {data.slots.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#1F1D1B] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold">
                        {s.label}{" "}
                        {s.tier === "VIP_NW_EXPRESS" && (
                          <span className="ml-1 rounded bg-[#E2B660]/20 px-1.5 py-0.5 text-[10px] text-[#E2B660]">
                            VIP NW
                          </span>
                        )}
                      </p>
                      <p className="text-[#F6F1E9]/65 tabular-nums">
                        Booked {s.booked_count} / {s.max_capacity}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            {
                              action: "UPDATE_SLOT",
                              slot: { id: s.id, max_capacity: s.max_capacity + 2 },
                            },
                            `Increased ${s.label} capacity to ${s.max_capacity + 2}`
                          )
                        }
                        className="rounded-lg border border-[#F6F1E9]/15 px-2.5 py-1 font-bold hover:border-[#E2B660]"
                      >
                        +2 Cap
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete pickup slot "${s.label}"?`)) {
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
                ))}
              </div>

              {/* Add New Slot Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSlotLabel.trim()) return;
                  runAction(
                    {
                      action: "CREATE_SLOT",
                      slot: {
                        label: newSlotLabel,
                        tier: newSlotTier,
                        max_capacity: Number(newSlotCap),
                      },
                    },
                    `Added pickup window ${newSlotLabel}`
                  ).then((ok) => {
                    if (ok) setNewSlotLabel("");
                  });
                }}
                className="space-y-2.5 border-t border-[#F6F1E9]/10 pt-4"
              >
                <p className="text-xs font-bold text-[#E2B660]">+ Add Pickup Window</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    placeholder="e.g. 4:15 PM – 5:00 PM"
                    value={newSlotLabel}
                    onChange={(e) => setNewSlotLabel(e.target.value)}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={newSlotCap}
                    onChange={(e) => setNewSlotCap(Number(e.target.value))}
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <select
                    value={newSlotTier}
                    onChange={(e) =>
                      setNewSlotTier(
                        e.target.value as "KITCHEN_PICKUP" | "VIP_NW_EXPRESS"
                      )
                    }
                    className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-xs outline-none"
                  >
                    <option value="KITCHEN_PICKUP">Kitchen Pickup</option>
                    <option value="VIP_NW_EXPRESS">VIP NW Express</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#C85A32] px-4 py-2 text-xs font-bold text-white hover:bg-[#A94724]"
                  >
                    Add Slot
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 4: KITCHEN PREP & SATURDAY ROUTES
           ========================================================= */}
        {tab === "kitchen" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex items-center gap-2 text-[#E2B660]">
                <ChefHat className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-[#F6F1E9]">
                  Zero-Math Production Sheet (PAID Orders)
                </h2>
              </div>
              <div className="space-y-2">
                {Object.entries(data.prepTotals).map(([ingredient, amount]) => {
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
                })}
              </div>

              <div className="border-t border-[#F6F1E9]/10 pt-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                  <Package className="h-4 w-4" /> Packaging Pick-List
                </p>
                <div className="space-y-1.5">
                  {Object.entries(data.packagingCounts).map(([vessel, count]) => (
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
                    Zone Delivery Stops ({deliveryOrders.length})
                  </p>
                  {deliveryOrders.map((o, i) => (
                    <div key={o.id} className="rounded-xl bg-[#1F1D1B] p-3 text-xs">
                      <p className="font-bold text-[#E2B660]">
                        Stop #{i + 1} • {o.delivery_zone} • {o.bag_number}
                      </p>
                      <p className="mt-0.5 font-semibold">{o.customer_name}</p>
                      <p className="text-[#F6F1E9]/75">
                        {o.delivery_address} ({o.postal_code}) • {o.customer_phone}
                      </p>
                    </div>
                  ))}
                  <a
                    href={googleMapsRouteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E2B660] py-3 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                  >
                    <Navigation className="h-4 w-4" />
                    Open Multi-Stop Google Maps Route
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================
            TAB 5: WAITLIST & BACKUP / RESTORE
           ========================================================= */}
        {tab === "waitlist" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <h2 className="text-lg font-extrabold">
                VIP Waitlist ({data.waitlist.length})
              </h2>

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
                  placeholder="Phone (403)..."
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
                    className="flex-1 rounded-xl bg-[#C85A32] px-3 py-2 text-xs font-bold text-white hover:bg-[#A94724]"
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
                      className="rounded-lg border border-[#C85A32]/40 p-1.5 text-[#C85A32] hover:bg-[#C85A32] hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Fail-Proof Backup & Restore */}
            <div className="space-y-4 rounded-2xl border border-[#E2B660]/30 bg-[#2B3529] p-5">
              <div className="flex items-center gap-2 text-[#E2B660]">
                <Database className="h-5 w-5" />
                <h2 className="text-lg font-extrabold text-[#F6F1E9]">
                  Database Storage & Fail-Proof Backup
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-[#F6F1E9]/80">
                All orders, menu items, pickup slots, and VIP waitlist subscribers are saved
                automatically to{" "}
                <strong>
                  {data.storageMode === "VERCEL_BLOB_PRIVATE"
                    ? "Private Vercel Blob Storage (encrypted, private, persistent across deployments)"
                    : "Local JSON file storage"}
                </strong>
                . Download a CSV or full JSON snapshot anytime.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={exportOrdersCsv}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#E2B660] py-3 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                >
                  <Download className="h-4 w-4" />
                  Export Orders CSV (Excel)
                </button>
                <button
                  type="button"
                  onClick={exportJsonBackup}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#F6F1E9]/20 bg-[#1F1D1B] py-3 text-xs font-bold hover:border-[#E2B660]"
                >
                  <Download className="h-4 w-4 text-[#E2B660]" />
                  Download Full JSON Backup
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#F6F1E9]/25 bg-[#1F1D1B]/60 py-4 text-xs font-semibold text-[#F6F1E9]/80 hover:border-[#E2B660]">
                <Upload className="h-4 w-4 text-[#E2B660]" />
                Restore from JSON Backup File
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}
      </main>

      {/* EDIT ORDER MODAL */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleEditOrderSubmit}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#F6F1E9]/15 bg-[#2B3529] p-6 text-[#F6F1E9] shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#E2B660]">
                Edit Order {editingOrder.order_number}
              </h3>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="text-[#F6F1E9]/65 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Customer Name</label>
                <input
                  type="text"
                  required
                  value={editingOrder.customer_name}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, customer_name: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold">Phone</label>
                <input
                  type="tel"
                  required
                  value={editingOrder.customer_phone}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, customer_phone: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold">Email</label>
              <input
                type="email"
                value={editingOrder.customer_email}
                onChange={(e) =>
                  setEditingOrder({ ...editingOrder, customer_email: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold">Payment Status</label>
                <select
                  value={editingOrder.payment_status}
                  onChange={(e) =>
                    setEditingOrder({
                      ...editingOrder,
                      payment_status: e.target.value as PaymentStatus,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                >
                  {PAYMENT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Kitchen Status</label>
                <select
                  value={editingOrder.kitchen_status}
                  onChange={(e) =>
                    setEditingOrder({
                      ...editingOrder,
                      kitchen_status: e.target.value as KitchenStatus,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                >
                  {KITCHEN_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {editingOrder.fulfillment_type !== "ZONE_DELIVERY" ? (
              <div>
                <label className="text-xs font-semibold">Pickup Window</label>
                <select
                  value={editingOrder.pickup_slot_id || ""}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, pickup_slot_id: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                >
                  {data.slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold">Delivery Address</label>
                  <input
                    type="text"
                    value={editingOrder.delivery_address || ""}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        delivery_address: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold">Postal Code</label>
                  <input
                    type="text"
                    value={editingOrder.postal_code || ""}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, postal_code: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm uppercase outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold">Notes</label>
              <input
                type="text"
                value={editingOrder.customer_notes || ""}
                onChange={(e) =>
                  setEditingOrder({ ...editingOrder, customer_notes: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-2 text-sm outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2B660] px-5 py-2 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
