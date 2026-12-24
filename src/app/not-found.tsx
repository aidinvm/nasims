import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#2B3529] px-4 text-center text-[#F6F1E9]">
      <p className="text-xs font-bold uppercase tracking-widest text-[#E2B660]">
        Nasim’s Calgary • 404
      </p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">
        Page Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#F6F1E9]/80">
        The page you’re looking for isn’t on this week’s menu. Head back to see Saturday’s
        fresh batch or join the VIP early-access list.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center rounded-2xl bg-[#C85A32] px-6 py-3.5 text-sm font-bold text-[#F6F1E9] shadow-lg transition hover:bg-[#A94724]"
      >
        Back to Nasim’s Calgary
      </Link>
    </main>
  );
}
