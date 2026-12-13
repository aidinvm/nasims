"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface CountdownProps {
  targetIso: string;
  labelPrefix: string;
}

function getRemaining(targetMs: number) {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs };
}

export function CountdownPill({ targetIso, labelPrefix }: CountdownProps) {
  const [time, setTime] = useState<{
    days: number;
    hours: number;
    mins: number;
    secs: number;
  } | null>(null);

  useEffect(() => {
    const targetMs = new Date(targetIso).getTime();
    const update = () => setTime(getRemaining(targetMs));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [targetIso]);

  const pad = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="inline-flex flex-wrap items-center gap-3 rounded-2xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/80 px-4 py-2.5 backdrop-blur-md">
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#E2B660]">
        <Clock className="h-3.5 w-3.5" />
        {labelPrefix}
      </span>
      <div className="flex items-center gap-1.5 text-sm font-bold tabular-nums text-[#F6F1E9]">
        {time ? (
          <>
            {time.days > 0 && (
              <span className="rounded-lg bg-[#3D4A3A] px-2 py-0.5">{time.days}d</span>
            )}
            <span className="rounded-lg bg-[#3D4A3A] px-2 py-0.5">{pad(time.hours)}h</span>
            <span className="text-[#C9963B]">:</span>
            <span className="rounded-lg bg-[#3D4A3A] px-2 py-0.5">{pad(time.mins)}m</span>
            <span className="text-[#C9963B]">:</span>
            <span className="rounded-lg bg-[#3D4A3A] px-2 py-0.5">{pad(time.secs)}s</span>
          </>
        ) : (
          <span className="text-[#F6F1E9]/60">--h : --m : --s</span>
        )}
      </div>
    </div>
  );
}
