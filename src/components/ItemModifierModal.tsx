"use client";

import { useState } from "react";
import Image from "next/image";
import { Flame, Plus, Sparkles, X, Check } from "lucide-react";
import { MenuItem } from "@/lib/types";

interface ItemModifierModalProps {
  item: MenuItem;
  upsellItem?: MenuItem;
  isLive: boolean;
  onClose: () => void;
  onAddToCart: (
    item: MenuItem,
    modifiers: Record<string, string>,
    upsell?: MenuItem
  ) => void;
}

export function ItemModifierModal({
  item,
  upsellItem,
  isLive,
  onClose,
  onAddToCart,
}: ItemModifierModalProps) {
  const [selectedMods, setSelectedMods] = useState<Record<string, string>>(() => {
    const defaults: Record<string, string> = {};
    item.modifiers?.forEach((group) => {
      if (group.options[0]) {
        defaults[group.label] = group.options[0].label;
      }
    });
    return defaults;
  });
  const [includeUpsell, setIncludeUpsell] = useState(false);

  const remaining = Math.max(0, item.initial_cap - item.sold_qty);
  const upsellRemaining = upsellItem
    ? Math.max(0, upsellItem.initial_cap - upsellItem.sold_qty)
    : 0;
  const totalPrice = item.base_price + (includeUpsell && upsellItem ? upsellItem.base_price : 0);
  const totalProtein =
    item.protein_grams + (includeUpsell && upsellItem ? upsellItem.protein_grams : 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#242220]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${item.name}`}
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#242220]/20 bg-[#F5EFE6] text-[#242220] shadow-2xl sm:rounded-3xl">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#242220]/80 text-[#F5EFE6] transition hover:bg-[#242220]"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Dish Photo */}
        <div className="relative h-56 w-full overflow-hidden bg-[#242220]">
          <Image
            src={item.image_url}
            alt={item.name}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, 512px"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#242220]/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#C9963B] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#242220]">
              {item.protein_grams}G PROTEIN • FEEDS {item.servings_per_box}
            </span>
            <span className="rounded-full bg-[#242220]/85 px-2.5 py-1 font-mono text-[11px] text-[#F5EFE6]">
              {remaining > 0 ? `${remaining} left in batch` : "SOLD OUT"}
            </span>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* Header */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C85A32]">
                  {item.sku} • {item.vessel_label}
                </p>
                <h3 className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#242220]">
                  {item.name}
                </h3>
              </div>
              <span className="font-mono text-xl font-bold text-[#242220]">
                ${item.base_price}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#3B3835]">
              {item.description}
            </p>
          </div>

          {/* Macro Strip */}
          <div className="grid grid-cols-4 gap-2 rounded-2xl border border-[#242220]/10 bg-[#FAF6F0] p-3 text-center">
            <div>
              <p className="font-mono text-sm font-bold text-[#C85A32]">
                {item.protein_grams}g
              </p>
              <p className="font-mono text-[10px] uppercase text-[#6E6862]">Protein</p>
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#242220]">
                {item.carbs_grams}g
              </p>
              <p className="font-mono text-[10px] uppercase text-[#6E6862]">Carbs</p>
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#242220]">
                {item.fat_grams}g
              </p>
              <p className="font-mono text-[10px] uppercase text-[#6E6862]">Fat</p>
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#242220]">
                {item.calories}
              </p>
              <p className="font-mono text-[10px] uppercase text-[#6E6862]">kcal/box</p>
            </div>
          </div>

          {/* Modifiers */}
          {item.modifiers?.map((group) => (
            <div key={group.id} className="space-y-2">
              <label className="flex items-center justify-between font-mono text-xs font-bold uppercase tracking-wider text-[#242220]">
                <span>{group.label}</span>
                {group.required && (
                  <span className="rounded bg-[#3D4A3A]/10 px-2 py-0.5 text-[10px] text-[#3D4A3A]">
                    Required
                  </span>
                )}
              </label>
              <div className="grid gap-2">
                {group.options.map((opt) => {
                  const active = selectedMods[group.label] === opt.label;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setSelectedMods((prev) => ({
                          ...prev,
                          [group.label]: opt.label,
                        }))
                      }
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                        active
                          ? "border-[#3D4A3A] bg-[#3D4A3A] font-medium text-[#F5EFE6]"
                          : "border-[#242220]/15 bg-[#FAF6F0] text-[#242220] hover:border-[#3D4A3A]/50"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          active
                            ? "border-[#C9963B] bg-[#C9963B] text-[#242220]"
                            : "border-[#242220]/30"
                        }`}
                      >
                        {active && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Smart Pairing Upsell */}
          {upsellItem && upsellRemaining > 0 && (
            <div className="rounded-2xl border border-[#C9963B]/50 bg-[#C9963B]/10 p-3.5">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#8C631C]">
                <Sparkles className="h-3.5 w-3.5" />
                Chef Pairing Upsell
              </div>
              <button
                type="button"
                onClick={() => setIncludeUpsell((v) => !v)}
                className="mt-2 flex w-full items-center justify-between gap-3 rounded-xl border border-[#242220]/10 bg-[#FAF6F0] p-2.5 text-left transition hover:border-[#C9963B]"
              >
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                    <Image
                      src={upsellItem.image_url}
                      alt={upsellItem.name}
                      fill
                      className="object-cover"
                      sizes="48px"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#242220]">
                      Add {upsellItem.name}
                    </p>
                    <p className="font-mono text-[11px] text-[#6E6862]">
                      +{upsellItem.protein_grams}g protein • +${upsellItem.base_price} CAD
                    </p>
                  </div>
                </div>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition ${
                    includeUpsell
                      ? "bg-[#3D4A3A] text-[#F5EFE6]"
                      : "bg-[#242220]/10 text-[#242220]"
                  }`}
                >
                  {includeUpsell ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </span>
              </button>
            </div>
          )}

          {/* Reheating Note */}
          <div className="rounded-xl border border-[#242220]/10 bg-[#FAF6F0] p-3 text-xs leading-relaxed text-[#3B3835]">
            <span className="inline-flex items-center gap-1 font-mono font-bold uppercase text-[#3D4A3A]">
              <Flame className="h-3.5 w-3.5 text-[#C85A32]" />
              Reheating Craft:
            </span>{" "}
            {item.reheating_instructions}
          </div>

          {/* CTA */}
          <button
            type="button"
            disabled={!isLive || remaining <= 0}
            onClick={() => {
              onAddToCart(
                item,
                selectedMods,
                includeUpsell ? upsellItem : undefined
              );
              onClose();
            }}
            className="flex w-full items-center justify-between rounded-2xl bg-[#C85A32] px-5 py-4 font-semibold text-[#F5EFE6] shadow-lg transition hover:bg-[#A94724] disabled:cursor-not-allowed disabled:bg-[#6E6862]"
          >
            <span>
              {!isLive
                ? "Opens Thursday 12:00 PM MST"
                : remaining <= 0
                ? "Sold Out for This Drop"
                : "Add to Saturday Box"}
            </span>
            <span className="font-mono text-sm">
              {totalProtein}g Protein • ${totalPrice.toFixed(2)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
