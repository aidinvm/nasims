import type { Metadata } from "next";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { AdminDashboard } from "@/components/AdminDashboard";
import { AdminLoginGate } from "@/components/AdminLoginGate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Nasim’s Operator Portal",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return <AdminLoginGate />;
  }
  return <AdminDashboard />;
}
