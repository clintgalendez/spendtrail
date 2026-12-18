import {
  formatCount,
  formatMoney,
  formatMultiple,
  formatOptionalMoney,
  formatPercent,
} from "@/lib/format";
import { derivedMetrics, type Totals } from "@/lib/report";

export function KpiTiles({ totals, currency }: { totals: Totals; currency: string }) {
  const m = derivedMetrics(totals);
  const tiles = [
    { label: "Ad spend", value: formatMoney(totals.spend_cents, currency, { compact: true }) },
    { label: "Revenue", value: formatMoney(totals.revenue_cents, currency, { compact: true }) },
    { label: "Return on ad spend", value: formatMultiple(m.roas) },
    { label: "Sales", value: formatCount(totals.sales) },
    { label: "Leads", value: formatCount(totals.leads) },
    { label: "Cost per lead", value: formatOptionalMoney(m.costPerLeadCents, currency) },
    { label: "Calls booked", value: formatCount(totals.calls_booked) },
    { label: "Show rate", value: formatPercent(m.showRate) },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
        >
          <dt className="text-sm text-zinc-600 dark:text-zinc-400">{tile.label}</dt>
          <dd className="mt-1 text-2xl font-semibold">{tile.value}</dd>
        </div>
      ))}
    </dl>
  );
}
