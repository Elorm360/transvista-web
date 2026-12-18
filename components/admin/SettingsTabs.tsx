"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export type SettingsTab = "team" | "roles" | "testers" | "guide";

/** Summary cards plus a strip that shows one Settings section at a time (kept in ?tab= so links and refreshes stay put). */
export default function SettingsTabs({
  initial,
  summary,
  panels,
}: {
  initial: SettingsTab;
  summary: Array<{ label: string; value: string; sub: string; warn?: boolean; tab: SettingsTab }>;
  panels: Record<SettingsTab, React.ReactNode>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [tab, setTab] = useState<SettingsTab>(initial);

  const go = (next: SettingsTab) => {
    setTab(next);
    router.replace(next === "team" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  };

  const tabs: Array<{ value: SettingsTab; label: string; hint: string }> = [
    { value: "team", label: "Team", hint: "Who can sign in" },
    { value: "roles", label: "Roles", hint: "What each role can open" },
    { value: "testers", label: "Test accounts", hint: "Pilot testers and test data" },
    { value: "guide", label: "How it works", hint: "Onboarding a team lead" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((card) => (
          <button key={card.label} type="button" onClick={() => go(card.tab)}
            className={cn("rounded-2xl border p-5 text-left shadow-sm transition-colors",
              card.warn ? "border-brand-orange-200 bg-brand-orange-50/60 hover:border-brand-orange-300" : "border-slate-200 bg-white hover:border-slate-300")}>
            <p className="text-sm font-medium text-slate-500">{card.label}</p>
            <p className={cn("mt-2 text-3xl font-semibold tabular-nums", card.warn ? "text-brand-orange-700" : "text-slate-900")}>{card.value}</p>
            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
          </button>
        ))}
      </div>

      <nav aria-label="Settings sections" className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="grid grid-cols-2 gap-1 lg:grid-cols-4">
          {tabs.map((t) => (
            <button key={t.value} type="button" onClick={() => go(t.value)} aria-current={tab === t.value ? "page" : undefined}
              className={cn("rounded-xl px-4 py-3 text-left transition-colors", tab === t.value ? "bg-slate-900 text-white" : "hover:bg-slate-50")}>
              <span className="block text-sm font-semibold">{t.label}</span>
              <span className={cn("block truncate text-xs", tab === t.value ? "text-white/70" : "text-slate-500")}>{t.hint}</span>
            </button>
          ))}
        </div>
      </nav>

      <div>{panels[tab]}</div>
    </div>
  );
}
