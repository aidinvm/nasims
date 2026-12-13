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
  ShoppingBag,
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
  protein_choice?: string;
}

interface ReceiptPayload {
  order: Order;
  reheatingGuides: { sku: string; name: string; instructions: string }[];
  pickupLocationLabel: string;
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
  const kitchenSlots = useMemo(
    () => slots.filter((s) => s.tier === "KITCHEN_PICKUP"),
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

  const [fulfillment, setFulfillment] = useState<FulfillmentType>("KITCHEN_PICKUP");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    kitchenSlots[0]?.id || ""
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

    if (fulfillment === "KITCHEN_PICKUP" && !selectedSlotId) {
      setError("Please choose a Saturday afternoon pickup window.");
      return;
    }
    if (fulfillment === "ZONE_DELIVERY") {
      if (!postalLooksCalgary) {
        setError("Zone delivery covers Calgary T2 & T3 postal codes. Enter a valid T2/T3 code.");
        return;
      }
      if (!deliveryAddress.trim()) {
        setError("Please enter your Calgary street address for Saturday afternoon delivery.");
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
              : fulfillment === "KITCHEN_PICKUP"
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
            protein_choice: c.protein_choice,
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
      className="fixed inset-0 z-50 flex justify-end bg-[#1F1D1B]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Your Saturday Box & Checkout"
    >
      <div className="relative flex h-full w-full max-w-xl flex-col bg-[#F6F1E9] text-[#1F1D1B] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#1F1D1B]/10 bg-[#2B3529] px-5 py-4 text-[#F6F1E9]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E2B660]">
              {receipt
                ? "Order Confirmed • Receipt Ready"
                : `${drop.service_date_label} Afternoon`}
            </p>
            <h2 className="mt-0.5 text-xl font-bold">
              {receipt ? `Receipt ${receipt.order.order_number}` : "Your Saturday Box"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setReceipt(null);
              onClose();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6F1E9]/10 text-[#F6F1E9] transition hover:bg-[#F6F1E9]/20"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {receipt ? (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#2B3529] p-5 text-[#F6F1E9]">
                <div className="flex items-center gap-2 text-[#E2B660]">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Box Reserved • {receipt.order.bag_number}
                  </span>
                </div>
                <h3 className="mt-2 text-2xl font-bold">
                  See you {receipt.serviceDateLabel} afternoon, {receipt.order.customer_name}!
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#F6F1E9]/85">
                  We’ve queued your Saturday 11:30 AM SMS alert (&ldquo;Your batch is hitting the
                  hearth&rdquo;) to <strong className="tabular-nums">{receipt.order.customer_phone}</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-4 text-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-[#3D4A3A]">
                  Saturday Afternoon Handoff
                </p>
                {receipt.order.fulfillment_type === "ZONE_DELIVERY" ? (
                  <p className="mt-1.5 text-[#1F1D1B]">
                    <strong>Calgary Zone Delivery ({receipt.order.delivery_zone}):</strong>{" "}
                    {receipt.order.delivery_address} ({receipt.order.postal_code}). Live driver
                    ETA SMS sent 20 minutes before afternoon arrival.
                  </p>
                ) : receipt.order.fulfillment_type === "VIP_NW_PICKUP" ? (
                  <p className="mt-1.5 text-[#1F1D1B]">
                    <strong>NW Calgary VIP Express Pickup:</strong> Window{" "}
                    <strong>{receipt.order.pickup_slot_label}</strong>. Your exact NW pickup
                    address is texted 2 hours prior. Pull up & text <strong>HERE</strong> for a
                    20-second handoff.
                  </p>
                ) : (
                  <p className="mt-1.5 text-[#1F1D1B]">
                    <strong>Saturday Kitchen Pickup:</strong> Window{" "}
                    <strong>{receipt.order.pickup_slot_label}</strong> at{" "}
                    {receipt.pickupLocationLabel}. Text <strong>HERE</strong> when you arrive for
                    a fast hot handoff.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-4">
                <div className="flex items-center justify-between border-b border-[#1F1D1B]/10 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#3D4A3A]">
                    Order Summary
                  </span>
                  <span className="rounded-full bg-[#C9963B]/20 px-2.5 py-0.5 text-xs font-bold text-[#7A5413] tabular-nums">
                    {receipt.order.total_protein_grams}g Total Protein
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-sm">
                  {receipt.order.items.map((oi, idx) => (
                    <div key={idx} className="flex justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#1F1D1B]">
                          {oi.quantity}× {oi.name}
                        </p>
                        {oi.protein_choice && (
                          <p className="text-xs text-[#6A645E]">
                            Protein: {oi.protein_choice}
                          </p>
                        )}
                      </div>
                      <span className="font-semibold tabular-nums">
                        ${(oi.unit_price * oi.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 space-y-1.5 border-t border-[#1F1D1B]/10 pt-3 text-sm tabular-nums">
                  <div className="flex justify-between text-[#3D3935]">
                    <span>Subtotal</span>
                    <span>${receipt.order.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-[#3D3935]">
                    <span>Delivery</span>
                    <span>
                      {receipt.order.delivery_fee === 0
                        ? "FREE"
                        : `$${receipt.order.delivery_fee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#3D3935]">
                    <span>Alberta GST (5%)</span>
                    <span>${receipt.order.gst_amount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-2 text-base font-bold text-[#1F1D1B]">
                    <span>Total Paid (CAD)</span>
                    <span>${receipt.order.total_paid.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#C9963B]/40 bg-[#C9963B]/10 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#7A5413]">
                  Quick Heating Guide (Your Exact Dishes)
                </p>
                <div className="mt-2.5 space-y-2.5 text-sm leading-relaxed text-[#1F1D1B]">
                  {receipt.reheatingGuides.map((g) => (
                    <div key={g.sku}>
                      <p className="font-semibold">{g.name}</p>
                      <p className="text-xs text-[#3D3935]">{g.instructions}</p>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1F1D1B]/20 bg-[#FCF9F4] py-3 text-sm font-semibold text-[#1F1D1B] transition hover:bg-[#E8DFD1]"
              >
                <Printer className="h-4 w-4" />
                Print / Save PDF Receipt
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2B3529]/10 text-[#2B3529]">
                <ShoppingBag className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#1F1D1B]">
                Your Saturday box is empty
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#6A645E]">
                Add any 2-person high-protein box to lock in your Saturday afternoon pickup or
                Calgary delivery slot.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-xl bg-[#C85A32] px-6 py-3 text-sm font-semibold text-[#F6F1E9] transition hover:bg-[#A94724]"
              >
                Browse This Week’s Menu
              </button>
            </div>
          ) : (
            <form onSubmit={handleCheckoutSubmit} className="space-y-6">
              {/* Free Delivery Progress Bar */}
              <div className="rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  {amountToFreeDelivery > 0 ? (
                    <span>
                      Add{" "}
                      <span className="text-[#C85A32] tabular-nums">
                        ${amountToFreeDelivery.toFixed(0)}
                      </span>{" "}
                      more for FREE Saturday Delivery
                    </span>
                  ) : (
                    <span className="text-[#2B3529]">
                      ✓ Unlocked: FREE Calgary Saturday Delivery!
                    </span>
                  )}
                  <span className="font-bold text-[#7A5413] tabular-nums">
                    {totalProtein}g Protein
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8DFD1]">
                  <div
                    className="h-full rounded-full bg-[#C9963B] transition-all duration-300"
                    style={{ width: `${freeDeliveryProgress}%` }}
                  />
                </div>
              </div>

              {/* Cart Items */}
              <div className="space-y-2.5">
                {cart.map((entry) => (
                  <div
                    key={entry.key}
                    className="flex items-center gap-3 rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-3"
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
                      <p className="truncate text-sm font-bold text-[#1F1D1B]">
                        {entry.item.name}
                      </p>
                      {entry.protein_choice && (
                        <p className="text-xs font-medium text-[#3D4A3A]">
                          Choice: {entry.protein_choice}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs font-semibold text-[#C85A32] tabular-nums">
                        ${(entry.item.base_price * entry.quantity).toFixed(2)} •{" "}
                        {entry.item.protein_grams * entry.quantity}g protein
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.key, -1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1F1D1B]/15 bg-[#F6F1E9] text-[#1F1D1B] hover:bg-[#E8DFD1]"
                        aria-label="Decrease quantity"
                      >
                        {entry.quantity === 1 ? (
                          <Trash2 className="h-3.5 w-3.5 text-[#C85A32]" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(entry.key, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1F1D1B]/15 bg-[#F6F1E9] text-[#1F1D1B] hover:bg-[#E8DFD1]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Step 1: Choose Saturday Afternoon Handoff */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2B3529]">
                  1. Choose Saturday Afternoon Handoff
                </p>

                <div className="grid gap-2">
                  {/* Option A: Saturday Kitchen Pickup */}
                  <button
                    type="button"
                    onClick={() => setFulfillment("KITCHEN_PICKUP")}
                    className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                      fulfillment === "KITCHEN_PICKUP"
                        ? "border-[#2B3529] bg-[#2B3529] text-[#F6F1E9]"
                        : "border-[#1F1D1B]/15 bg-[#FCF9F4] text-[#1F1D1B]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                      <div>
                        <p className="text-sm font-bold">Saturday Kitchen Pickup</p>
                        <p
                          className={`text-xs ${
                            fulfillment === "KITCHEN_PICKUP"
                              ? "text-[#F6F1E9]/80"
                              : "text-[#6A645E]"
                          }`}
                        >
                          Afternoon windows starting 12:30 PM • 16 Ave & Centre St N
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#E2B660]">FREE</span>
                  </button>

                  {/* Option B: Calgary Zone Delivery */}
                  <button
                    type="button"
                    disabled={remainingDeliveryStops <= 0}
                    onClick={() => setFulfillment("ZONE_DELIVERY")}
                    className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition disabled:opacity-50 ${
                      fulfillment === "ZONE_DELIVERY"
                        ? "border-[#2B3529] bg-[#2B3529] text-[#F6F1E9]"
                        : "border-[#1F1D1B]/15 bg-[#FCF9F4] text-[#1F1D1B]"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                      <div>
                        <p className="text-sm font-bold">Calgary Zone Delivery (T2 / T3)</p>
                        <p
                          className={`text-xs ${
                            fulfillment === "ZONE_DELIVERY"
                              ? "text-[#F6F1E9]/80"
                              : "text-[#6A645E]"
                          }`}
                        >
                          Saturday afternoon • {remainingDeliveryStops} of{" "}
                          {drop.max_delivery_stops} route stops left
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#E2B660] tabular-nums">
                      {subtotal >= drop.free_delivery_threshold
                        ? "FREE"
                        : `$${drop.flat_delivery_fee}`}
                    </span>
                  </button>

                  {/* Option C: NW Calgary VIP Express Pickup (Clearly Defined!) */}
                  {vipSlot && (
                    <button
                      type="button"
                      onClick={() => setFulfillment("VIP_NW_PICKUP")}
                      className={`flex items-start justify-between rounded-2xl border p-3.5 text-left transition ${
                        fulfillment === "VIP_NW_PICKUP"
                          ? "border-[#2B3529] bg-[#2B3529] text-[#F6F1E9]"
                          : "border-[#C9963B]/50 bg-[#C9963B]/10 text-[#1F1D1B]"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C9963B]" />
                        <div>
                          <p className="text-sm font-bold">NW Calgary VIP Express Pickup</p>
                          <p
                            className={`text-xs leading-snug ${
                              fulfillment === "VIP_NW_PICKUP"
                                ? "text-[#F6F1E9]/80"
                                : "text-[#3D3935]"
                            }`}
                          >
                            Fast 20-sec NW driveway handoff (1:00–3:00 PM). Max 5 cars/drop •{" "}
                            <strong>{vipSlot.max_capacity - vipSlot.booked_count} spots left</strong>
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-[#C9963B]">
                        VIP FREE
                      </span>
                    </button>
                  )}
                </div>

                {/* Saturday Afternoon Slot Selector */}
                {fulfillment === "KITCHEN_PICKUP" && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {kitchenSlots.map((slot) => {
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
                              ? "border-[#C85A32] bg-[#C85A32]/10 text-[#1F1D1B] ring-1 ring-[#C85A32]"
                              : "border-[#1F1D1B]/15 bg-[#FCF9F4] text-[#1F1D1B]"
                          }`}
                        >
                          <p className="text-xs font-bold tabular-nums">{slot.label}</p>
                          <p className="mt-0.5 text-[11px] text-[#6A645E] tabular-nums">
                            {left > 0 ? `${left} spots left` : "FULL"}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Postal Code & Address for Delivery */}
                {fulfillment === "ZONE_DELIVERY" && (
                  <div className="space-y-2.5 rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-3.5">
                    <div>
                      <label className="text-xs font-semibold text-[#3D3935]">
                        Calgary Postal Code (T2 or T3)
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. T2N 1N4"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm uppercase text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                      />
                      {postalCode.length >= 2 && (
                        <p
                          className={`mt-1 text-xs font-medium ${
                            postalLooksCalgary ? "text-[#2B3529]" : "text-[#C85A32]"
                          }`}
                        >
                          {postalLooksCalgary
                            ? "✓ Confirmed inside Calgary Saturday delivery zone."
                            : "Outside T2/T3 delivery zone — choose free Saturday Kitchen Pickup."}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#3D3935]">
                        Street Address & Unit / Buzz Code
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="1420 Kensington Rd NW"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Step 2: Contact & Square Checkout */}
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2B3529]">
                  2. Contact Details & Express Pay
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile (403) 555-0199"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                  />
                </div>
                <input
                  type="email"
                  required
                  placeholder="Email for receipt & heating guide"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                />
                <input
                  type="text"
                  placeholder="Optional allergy note or vehicle color for pickup"
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#1F1D1B]/20 bg-white px-3.5 py-2.5 text-sm text-[#1F1D1B] outline-none focus:border-[#2B3529]"
                />
                <label className="flex items-start gap-2.5 rounded-xl bg-[#FCF9F4] p-3 text-xs text-[#3D3935]">
                  <input
                    type="checkbox"
                    checked={smsOptIn}
                    onChange={(e) => setSmsOptIn(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#2B3529]"
                  />
                  <span>
                    Send me Saturday 11:30 AM kitchen updates & pickup / delivery ETA alerts via
                    SMS.
                  </span>
                </label>
              </div>

              {/* Totals */}
              <div className="space-y-1.5 rounded-2xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-4 text-sm tabular-nums">
                <div className="flex justify-between text-[#3D3935]">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#3D3935]">
                  <span>Saturday Handoff</span>
                  <span>{deliveryFee === 0 ? "FREE" : `$${deliveryFee.toFixed(2)}`}</span>
                </div>
                <div className="flex justify-between text-[#3D3935]">
                  <span>Alberta GST (5%)</span>
                  <span>${gstAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#1F1D1B]/10 pt-2 text-base font-bold text-[#1F1D1B]">
                  <span>Total (CAD)</span>
                  <span>${totalCad.toFixed(2)}</span>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-[#C85A32] bg-[#C85A32]/10 px-3.5 py-2.5 text-xs font-semibold text-[#A94724]">
                  {error}
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C85A32] py-4 text-sm font-bold text-[#F6F1E9] shadow-lg transition hover:bg-[#A94724] disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  {submitting
                    ? "Reserving Your Slot..."
                    : `Pay $${totalCad.toFixed(2)} CAD • Apple Pay, Google Pay & Card`}
                </button>
                <p className="flex items-center justify-center gap-1.5 text-center text-xs text-[#6A645E]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#2B3529]" />
                  Secured by Square Canada • Instant receipt & slot lock
                </p>
                <p className="text-center text-[11px] leading-relaxed text-[#6A645E]">
                  Refundable &gt;24h before Saturday pickup (minus card fee); non-refundable within
                  24h. Running &gt;15 min late? Just text us!
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
