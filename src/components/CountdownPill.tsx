"use client";

import { useEffect, useState } from "react";

interface CountdownProps {
  targetIso: string;
  labelPrefix: string;
  compact?: boolean;
}

function getRemaining(targetMs: number) {
  const diff = Math.max(0, targetMs - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { days, hours, mins, secs };
}

export function CountdownPill({ targetIso, labelPrefix, compact }: CountdownProps) {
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

  if (!time) {
    return (
      <span className="font-mono text-xs uppercase tracking-wider text-[#F5EFE6]/80">
        {labelPrefix} --:--:--
      </span>
    );
  }

  if (compact) {
    return (
      <span className="font-mono text-xs font-bold tracking-tight text-[#F5EFE6]">
        {labelPrefix} {time.days > 0 ? `${time.days}d ` : ""}
        {pad(time.hours)}:{pad(time.mins)}:{pad(time.secs)}
      </span>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-3 rounded-xl border border-[#F5EFE6]/15 bg-[#242220]/70 px-4 py-2.5 backdrop-blur-md">
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#C9963B]">
        {labelPrefix}
      </span>
      <div className="flex items-center gap-2 font-mono text-sm font-bold text-[#F5EFE6]">
        {time.days > 0 && (
          <span className="rounded bg-[#3D4A3A] px-2 py-0.5">{time.days}d</span>
        )}
        <span className="rounded bg-[#3D4A3A] px-2 py-0.5">{pad(time.hours)}h</span>
        <span className="text-[#C9963B]">:</span>
        <span className="rounded bg-[#3D4A3A] px-2 py-0.5">{pad(time.mins)}m</span>
        <span className="text-[#C9963B]">:</span>
        <span className="rounded bg-[#3D4A3A] px-2 py-0.5">{pad(time.secs)}s</span>
      </div>
    </div>
  );
}
