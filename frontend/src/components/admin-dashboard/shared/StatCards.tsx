import KpiCard from "./KpiCard";

export interface StatCardItem {
  label: string;
  value: number;
  note: string;
  icon: string;
  tone: "blue" | "emerald" | "gold" | "red" | "slate" | "navy";
}

const columns: Record<number, string> = {
  2: "sm:grid-cols-2",
  4: "sm:grid-cols-2 xl:grid-cols-4",
  6: "sm:grid-cols-2 xl:grid-cols-3",
};

export default function StatCards({ items, label }: { items: StatCardItem[]; label: string }) {
  return (
    <section aria-label={label} className={`grid gap-4 ${columns[items.length] ?? "sm:grid-cols-3"}`}>
      {items.map((item) => (
        <KpiCard key={item.label} title={item.label} value={item.value.toLocaleString("en-US")} note={item.note} icon={item.icon} accent={item.tone} />
      ))}
    </section>
  );
}
