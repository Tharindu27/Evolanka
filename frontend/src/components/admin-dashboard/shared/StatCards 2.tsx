type Tone = "blue" | "emerald" | "gold" | "red" | "slate" | "navy";

export interface StatCardItem {
  label: string;
  value: number;
  icon: string;
  tone: Tone;
}

const toneClass: Record<Tone, string> = {
  blue: "bg-[#003d9b]/10 text-tertiary border-[#003d9b]/20",
  emerald: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  gold: "bg-[#b08d1f]/12 text-[#b08d1f] border-[#b08d1f]/20",
  red: "bg-red-500/10 text-red-600 border-red-500/20",
  slate: "bg-slate-500/10 text-slate-500 border-slate-500/20",
  navy: "bg-primary/10 text-primary border-primary/20",
};

const gridClass = "grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]";

export default function StatCards({ items, label }: { items: StatCardItem[]; label: string }) {
  return (
    <section aria-label={label} className={gridClass}>
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-3 rounded-[18px] border border-outline-variant bg-surface-container-low p-4 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${toneClass[item.tone]}`}>
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{item.icon}</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">{item.label}</p>
            <p className="text-2xl font-black tracking-tight text-on-surface">{item.value.toLocaleString("en-US")}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
