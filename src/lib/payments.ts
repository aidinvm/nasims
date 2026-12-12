import { PaymentProviderId } from "./types";

export interface PaymentGatewayOption {
  id: PaymentProviderId;
  name: string;
  badge: string;
  monthlyFeeCad: number;
  onlineRateSummary: string;
  effectiveFeeOn65OrderCad: number;
  supportsAppleGooglePay: boolean;
  localNote: string;
}

export const CANADIAN_PAYMENT_GATEWAYS: PaymentGatewayOption[] = [
  {
    id: "HELCIM",
    name: "Helcim (Interchange-Plus)",
    badge: "Cheapest Card Rate • Calgary HQ",
    monthlyFeeCad: 0,
    onlineRateSummary: "Interchange + 0.50% + $0.25 CAD (~2.49% + $0.25 avg)",
    effectiveFeeOn65OrderCad: 1.87,
    supportsAppleGooglePay: true,
    localNote: "Headquartered in Calgary, AB. Optional Fee Saver passes card fees if desired.",
  },
  {
    id: "SQUARE",
    name: "Square Canada",
    badge: "Lowest Flat Rate + Curbside POS",
    monthlyFeeCad: 0,
    onlineRateSummary: "2.8% + $0.30 CAD online (2.6% in-person tap)",
    effectiveFeeOn65OrderCad: 2.12,
    supportsAppleGooglePay: true,
    localNote: "Instant approval & seamless if you ever accept tap-to-pay at curbside.",
  },
  {
    id: "STRIPE",
    name: "Stripe Canada",
    badge: "Fastest 1-Tap Express Checkout",
    monthlyFeeCad: 0,
    onlineRateSummary: "2.9% + $0.30 CAD online",
    effectiveFeeOn65OrderCad: 2.19,
    supportsAppleGooglePay: true,
    localNote: "Best-in-class Apple Pay, Google Pay, Link 1-tap sheet & webhook tooling.",
  },
  {
    id: "INTERAC_ETRANSFER",
    name: "Interac e-Transfer (Manual / Autodeposit)",
    badge: "$0 Processing Fee",
    monthlyFeeCad: 0,
    onlineRateSummary: "$0.00 fee (optional zero-fee Canadian alternative)",
    effectiveFeeOn65OrderCad: 0,
    supportsAppleGooglePay: false,
    localNote: "Zero card fees for repeat VIP regulars; requires auto-deposit reconciliation.",
  },
];

export function getActivePaymentProvider(): PaymentProviderId {
  const configured = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER as
    | PaymentProviderId
    | undefined;
  return configured || "DEMO_PREVIEW";
}
