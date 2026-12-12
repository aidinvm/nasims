"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Minus,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  DropConfig,
  FulfillmentType,
  MenuItem,
  Order,
  PickupSlot,
} from "@/lib/types";

export interface CartEntry {
  key: string;
  item: MenuItem;
  quantity: number;
  selected_modifiers: Record<string, string>;
}

interface ReceiptPayload {
  order: Order;
  reheatingGuides: { sku: string; name: string; instructions: string }[];
  commissaryAddress: string;
  serviceDateLabel: string;
}

interface CheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  drop: DropConfig;
  slots: PickupSlot[];
  cart: CartEntry[];
  onUpdateQty: (key: string, delta: number) => void;
  onClearCart: () => void;
  onOrderComplete: () => void;
}

export function CheckoutDrawer({
  open,
  onClose,
  drop,
  slots,
  cart,
  onUpdateQty,
  onClearCart,
  onOrderComplete,
}: CheckoutDrawerProps) {
  const curbsideSlots = useMemo(
    () => slots.filter((s) => s.tier === "COMMISSARY_CURBSIDE"),
    [slots]
  );
  const vipSlot = useMemo(
    () =>
      slots.find(
        (s) =>
          s.tier === "VIP_NW_EXPRESS" &&
          !s.is_hidden &&
          s.booked_count < s.max_capacity
      ),
    [slots]
  );

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("COMMISSARY_PICKUP");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    curbsideSlots[0]?.id || ""
  );
  const [postalCode, setPostalCode] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [smsOptIn, setSmsOptIn] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptPayload | null>(null);

  if (!open) return null;

  const subtotal = cart.reduce((sum, c) => sum + c.item.base_price * c.quantity, 0);
  const totalProtein = cart.reduce(
    (sum, c) => sum + c.item.protein_grams * c.quantity,
    0
  );
  const amountToFreeDelivery = Math.max(0, drop.free_delivery_threshold - subtotal);
  const freeDeliveryProgress = Math.min(
    100,
    Math.round((subtotal / drop.free_delivery_threshold) * 100)
  );
  const deliveryFee =
    fulfillment === "ZONE_DELIVERY"
      ? subtotal >= drop.free_delivery_threshold
        ? 0
        : drop.flat_delivery_fee
      : 0;
  const gstAmount = Number(((subtotal + deliveryFee) * drop.gst_rate).toFixed(2));
  const totalCad = Number((subtotal + deliveryFee + gstAmount).toFixed(2));
  const remainingDeliveryStops = Math.max(
    0,
    drop.max_delivery_stops - drop.booked_delivery_stops
  );

  const cleanedPostal = postalCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const postalLooksCalgary =
    cleanedPostal.length >= 2 &&
    (cleanedPostal.startsWith("T2") || cleanedPostal.startsWith("T3"));

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (fulfillment === "COMMISSARY_PICKUP" && !selectedSlotId) {
      setError("Please pick a 15-minute curbside arrival window.");
      return;
    }
    if (fulfillment === "ZONE_DELIVERY") {
      if (!postalLooksCalgary) {
        setError("Zone delivery covers Calgary T2 & T3 postal codes. Enter a valid T2/T3 code.");
        return;
      }
      if (!deliveryAddress.trim()) {
        setError("Please enter your Calgary street address for Saturday delivery.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout/square", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          customer_email: customerEmail,
          fulfillment_type: fulfillment,
          pickup_slot_id:
            fulfillment === "VIP_NW_PICKUP"
              ? vipSlot?.id
              : fulfillment === "COMMISSARY_PICKUP"
              ? selectedSlotId
              : undefined,
          delivery_address:
            fulfillment === "ZONE_DELIVERY" ? deliveryAddress : undefined,
          postal_code: fulfillment === "ZONE_DELIVERY" ? postalCode : undefined,
          customer_notes: customerNotes,
          sms_opt_in: smsOptIn,
          items: cart.map((c) => ({
            sku: c.item.sku,
            quantity: c.quantity,
            selected_modifiers: c.selected_modifiers,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not reserve your Saturday box.");
      } else if (data.mode === "SQUARE_LIVE" && data.checkoutUrl) {
        onClearCart();
        onOrderComplete();
        window.location.href = data.checkoutUrl;
      } else {
        setReceipt(data);
        onClearCart();
        onOrderComplete();
      }
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#242220]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Your Saturday Box & Checkout"
    >
      <div className="relative flex h-full w-full max-w-xl flex-col bg-[#F5EFE6] text-[#242220] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#242220]/10 bg-[#3D4A3A] px-5 py-4 text-[#F5EFE6]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C9963B]">
              {receipt ? "ORDER CONFIRMED • RECEIPT READY" : `${drop.service_date_label} HANDOFF`}
            </p>
            <h2 className="font-serif text-xl font-bold">
              {receipt ? `Receipt ${receipt.order.order_number}` : "Your Saturday Box"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5EFE6]/10 text-[#F5EFE6] transition hover:bg-[#F5EFE6]/20"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {receipt ? (
            /* BRANDED DIGITAL RECEIPT */
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#3D4A3A]/20 bg-[#3D4A3A] p-5 text-[#F5EFE6]">
                <div className="flex items-center gap-2 text-[#C9963B]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider">
                    Box Reserved • {receipt.order.bag_number}
                  </span>
                </div>
                <h3 className="mt-2 font-serif text-2xl font-bold">
                  See you {receipt.serviceDateLabel}, {receipt.order.customer_name}!
                </h3>
                <p className="mt-1 text-sm text-[#F5EFE6]/80">
                  We’ve queued your Saturday 3:30 PM SMS alert (&ldquo;Your batch is hitting the
                  deck oven&rdquo;) to <span className="font-mono">{receipt.order.customer_phone}</span>.
                </p>
              </div>

              {/* Handoff Details */}
              <div className="rounded-2xl border border-[#242220]/12 bg-[#FAF6F0] p-4 text-sm">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#3D4A3A]">
                  Handoff Instructions
                </p>
                {receipt.order.fulfillment_type === "ZONE_DELIVERY" ? (
                  <p className="mt-1.5 text-[#242220]">
                    <strong>Calgary Zone Delivery ({receipt.order.delivery_zone}):</strong>{" "}
                    {receipt.order.delivery_address} ({receipt.order.postal_code}). Live driver
                    ETA SMS sent 20 minutes before arrival.
                  </p>
                ) : (
                  <p className="mt-1.5 text-[#242220]">
                    <strong>
                      {receipt.order.fulfillment_type === "VIP_NW_PICKUP"
                        ? "NW Calgary VIP Express Pickup"
                        : "Commissary Curbside Pickup"}
                      :
                    </strong>{" "}
                    Window <strong>{receipt.order.pickup_slot_label}</strong> at{" "}
                    {receipt.commissaryAddress}. Text <strong>HERE</strong> when you pull in for a
                    20-second hot handoff.
                  </p>
                )}
              </div>

              {/* Itemized Breakdown + AB 5% GST */}
              <div className="rounded-2xl border border-[#242220]/12 bg-[#FAF6F0] p-4">
                <div className="flex items-center justify-between border-b border-[#242220]/10 pb-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#3D4A3A]">
                    Itemized Summary
                  </span>
                  <span className="rounded-full bg-[#C9963B]/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#8C631C]">
                    {receipt.order.total_protein_grams}g Total Protein
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-sm">
                  {receipt.order.items.map((oi, idx) => (
                    <div key={idx} className="flex justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#242220]">
                          {oi.quantity}× {oi.name}
                        </p>
                        {Object.entries(oi.selected_modifiers).length > 0 && (
                          <p className="text-xs text-[#6E6862]">
                            {Object.values(oi.selected_modifiers).join(" • ")}
                          </p>
                        )}
                      </div>
                      <span className="font-mono font-semibold">
                        ${(oi.unit_price * oi.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-1 border-t border-[#242220]/10 pt-3 font-mono text-xs">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>${receipt.order.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    <span>
                      {receipt.order.delivery_fee === 0
                        ? "FREE"
                        : `$${receipt.order.delivery_fee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Alberta GST (5%)</span>
                    <span>${receipt.order.gst_amount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-sm font-bold text-[#242220]">
                    <span>Total Paid (CAD)</span>
                    <span>${receipt.order.total_paid.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Tailored Reheating Guide */}
              <div className="rounded-2xl border border-[#C9963B]/40 bg-[#C9963B]/10 p-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C631C]">
                  Tailored Reheating Guide (Your Exact Dishes)
                </p>
                <div className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-[#242220]">
                  {receipt.reheatingGuides.map((g) => (
                    <div key={g.sku}>
                      <p className="font-semibold">{g.name}</p>
                      <p className="text-[#3B3835]">{g.instructions}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#242220]/20 bg-[#FAF6F0] py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#242220] transition hover:bg-[#E8DEC9]"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF Receipt
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3D4A3A]/10 text-[#3D4A3A]">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-serif text-xl font-bold text-[#242220]">
                Your Saturday box is empty
              </h3>
              <p className="mt-1 max-w-xs text-sm text-[#6E6862]">
                Add any 2-person high-protein shareable box to unlock Saturday curbside pickup or
                Calgary zone delivery.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-xl bg-[#C85A32] px-5 py-2.5 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#A94724]"
              >
                Explore This Week’s Menu
              </button>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-6">
              {/* Free Delivery Progress Bar */}
              <div className="rounded-2xl border border-[#3D4A3A]/15 bg-[#FAF6F0] p-3.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  {amountToFreeDelivery > 0 ? (
                    <span>
                      Add <strong className="font-mono text-[#C85A32]">${amountToFreeDelivery.toFixed(0)}</strong>{" "}
                      more for <strong>FREE Saturday Delivery</strong>
                    </span>
                  ) : (
                    <span className="font-semibold text-[#3D4A3A]">
                      Unlocked: FREE Calgary Saturday Delivery!
                    </span>
                  )}
                  <span className="font-mono text-[11px] font-bold text-[#8C631C]">
                    {totalProtein}g Protein
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8DEC9]">
                  <div
                    className="h-full rounded-full bg-[#C9963B] transition-all duration-300"
                    style={{ width: `${freeDeliveryProgress}%` }}
                  />
                </div>
              </div>

              {/* Cart Items */}
              <div className="space-y-3">
                {cart.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center gap-3 rounded-2xl border border-[#242220]/10 bg-[#FAF6F0] p-3"
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                      <Image
                        src={entry.item.image_url}
                        alt={entry.item.name}
                        fill
                        className="object-cover"
                        sizes="64px"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-serif text-sm font-bold text-[#242220]">
                        {entry.item.name}
                      </p>
                      {Object.values(entry.selected_modifiers).length > 0 && (
                        <p className="truncate text-[11px] text-[#6E6862]">
                          {Object.values(entry.selected_modifiers).join(" • ")}
                        </p>
                      )}
                      <p className="mt-0.5 font-mono text-xs font-bold text-[#C85A32]">
                        ${(entry.item.base_price * entry.quantity).toFixed(2)} •{" "}
                        {entry.item.protein_grams * entry.quantity}g protein
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.key, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#242220]/15 bg-[#F5EFE6] text-[#242220] hover:bg-[#E8DEC9]"
                        aria-label="Decrease quantity"
                      >
                        {entry.quantity === 1 ? (
                          <Trash2 className="h-3.5 w-3.5 text-[#C85A32]" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="w-5 text-center font-mono text-xs font-bold">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.key, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#242220]/15 bg-[#F5EFE6] text-[#242220] hover:bg-[#E8DEC9]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Step 1: Fulfillment & Slot Selector */}
              <div className="space-y-3">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#3D4A3A]">
                  1. Choose Saturday Handoff Mode
                </p>

                <div className="grid gap-2">
                  {/* Tier 1: Commissary Curbside */}
                  <button
                    type="button"
                    onClick={() => setFulfillment("COMMISSARY_PICKUP")}
                    className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                      fulfillment === "COMMISSARY_PICKUP"
                        ? "border-[#3D4A3A] bg-[#3D4A3A] text-[#F5EFE6]"
                        : "border-[#242220]/15 bg-[#FAF6F0] text-[#242220]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                      <div>
                        <p className="text-sm font-semibold">
                          Commissary Curbside Pickup
                        </p>
                        <p
                          className={`text-xs ${
                            fulfillment === "COMMISSARY_PICKUP"
                              ? "text-[#F5EFE6]/75"
                              : "text-[#6E6862]"
                          }`}
                        >
                          15-min arrival windows • 16 Ave & Centre St N
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#C9963B]">FREE</span>
                  </button>

                  {/* Tier 2: Calgary Zone Delivery */}
                  <button
                    type="button"
                    disabled={remainingDeliveryStops <= 0}
                    onClick={() => setFulfillment("ZONE_DELIVERY")}
                    className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition disabled:opacity-50 ${
                      fulfillment === "ZONE_DELIVERY"
                        ? "border-[#3D4A3A] bg-[#3D4A3A] text-[#F5EFE6]"
                        : "border-[#242220]/15 bg-[#FAF6F0] text-[#242220]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                      <div>
                        <p className="text-sm font-semibold">Calgary Zone Delivery (T2 / T3)</p>
                        <p
                          className={`text-xs ${
                            fulfillment === "ZONE_DELIVERY"
                              ? "text-[#F5EFE6]/75"
                              : "text-[#6E6862]"
                          }`}
                        >
                          {remainingDeliveryStops} of {drop.max_delivery_stops} route stops left
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#C9963B]">
                      {subtotal >= drop.free_delivery_threshold
                        ? "FREE"
                        : `$${drop.flat_delivery_fee}`}
                    </span>
                  </button>

                  {/* Tier 3: NW Calgary VIP Express (Strict 5-car Bylaw 1P2007 cap) */}
                  {vipSlot && (
                    <button
                      type="button"
                      onClick={() => setFulfillment("VIP_NW_PICKUP")}
                      className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                        fulfillment === "VIP_NW_PICKUP"
                          ? "border-[#3D4A3A] bg-[#3D4A3A] text-[#F5EFE6]"
                          : "border-[#C9963B]/40 bg-[#C9963B]/10 text-[#242220]"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                        <div>
                          <p className="text-sm font-semibold">
                            NW Calgary VIP Express Pickup
                          </p>
                          <p
                            className={`text-xs ${
                              fulfillment === "VIP_NW_PICKUP"
                                ? "text-[#F5EFE6]/75"
                                : "text-[#6E6862]"
                            }`}
                          >
                            Strictly capped at {vipSlot.max_capacity} cars/drop •{" "}
                            {vipSlot.max_capacity - vipSlot.booked_count} spots left
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#C9963B]">VIP FREE</span>
                    </button>
                  )}
                </div>

                {/* Slot Selector for Curbside */}
                {fulfillment === "COMMISSARY_PICKUP" && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {curbsideSlots.map((slot) => {
                      const left = Math.max(0, slot.max_capacity - slot.booked_count);
                      const active = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={left === 0}
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition disabled:opacity-40 ${
                            active
                              ? "border-[#C85A32] bg-[#C85A32]/10 text-[#242220] ring-1 ring-[#C85A32]"
                              : "border-[#242220]/15 bg-[#FAF6F0] text-[#242220]"
                          }`}
                        >
                          <p className="font-mono text-xs font-bold">{slot.label}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-[#6E6862]">
                            {left > 0 ? `${left} of ${slot.max_capacity} spots left` : "FULL"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Postal Code & Address for Delivery */}
                {fulfillment === "ZONE_DELIVERY" && (
                  <div className="space-y-2.5 rounded-2xl border border-[#242220]/12 bg-[#FAF6F0] p-3.5">
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E6862]">
                        Calgary Postal Code (T2 / T3)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. T2N 1N4"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#242220]/20 bg-white px-3 py-2 font-mono text-sm uppercase text-[#242220] outline-none focus:border-[#3D4A3A]"
                      />
                      {postalCode.length >= 2 && (
                        <p
                          className={`mt-1 font-mono text-[11px] ${
                            postalLooksCalgary ? "text-[#3D4A3A]" : "text-[#C85A32]"
                          }`}
                        >
                          {postalLooksCalgary
                            ? "✓ Confirmed inside Calgary Saturday delivery zone."
                            : "Outside T2/T3 delivery zone — choose free Curbside Pickup."}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#6E6862]">
                        Street Address & Unit / Buzz Code
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="1420 Kensington Rd NW"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#242220]/20 bg-white px-3 py-2 text-sm text-[#242220] outline-none focus:border-[#3D4A3A]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Contact & Express Checkout */}
              <div className="space-y-3">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#3D4A3A]">
                  2. Handoff Contact & Express Payment
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="rounded-xl border border-[#242220]/20 bg-white px-3.5 py-2.5 text-sm text-[#242220] outline-none focus:border-[#3D4A3A]"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile (403) 555-0199"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="rounded-xl border border-[#242220]/20 bg-white px-3.5 py-2.5 text-sm text-[#242220] outline-none focus:border-[#3D4A3A]"
                  />
                </div>
                <input
                  type="email"
                  required
                  placeholder="Email for PDF receipt & reheating guide"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#242220]/20 bg-white px-3.5 py-2.5 text-sm text-[#242220] outline-none focus:border-[#3D4A3A]"
                />
                <input
                  type="text"
                  placeholder="Optional allergies or curbside car color"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#242220]/20 bg-white px-3.5 py-2.5 text-sm text-[#242220] outline-none focus:border-[#3D4A3A]"
                />
                <label className="flex items-start gap-2.5 rounded-xl bg-[#FAF6F0] p-3 text-xs text-[#3B3835]">
                  <input
                    type="checkbox"
                    checked={smsOptIn}
                    onChange={(e) => setSmsOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#3D4A3A]"
                  />
                  <span>
                    Send me Saturday 3:30 PM oven updates & curbside arrival / live driver ETA
                    alerts via SMS.
                  </span>
                </label>
              </div>

              {/* Totals */}
              <div className="space-y-1.5 rounded-2xl border border-[#242220]/12 bg-[#FAF6F0] p-4 font-mono text-xs">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Saturday Handoff</span>
                  <span>{deliveryFee === 0 ? "FREE" : `$${deliveryFee.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between">
                  <span>Alberta GST (5%)</span>
                  <span>${gstAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#242220]/10 pt-2 text-sm font-bold text-[#242220]">
                  <span>Total (CAD)</span>
                  <span>${totalCad.toFixed(2)}</span>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-[#C85A32] bg-[#C85A32]/10 px-3.5 py-2.5 text-xs font-medium text-[#A94724]">
                  {error}
                </div>
              )}

              {/* Express Checkout Buttons */}
              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#242220] py-3.5 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#3B3835] disabled:opacity-60"
                >
                  <Lock className="h-4 w-4 text-[#C9963B]" />
                  {submitting
                    ? "Reserving Slot & Opening Square..."
                    : `Pay $${totalCad.toFixed(2)} CAD with Square (Apple / Google Pay)`}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-center font-mono text-[10px] text-[#6E6862]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#3D4A3A]" />
                  Powered by Square Canada • 2.8% + $0.30 CAD • Apple Pay & Google Pay
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
