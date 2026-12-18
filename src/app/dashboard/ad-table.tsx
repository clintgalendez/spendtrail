import { formatCount, formatMoney, formatMultiple, formatOptionalMoney } from "@/lib/format";
import { ratio, type AdReportRow } from "@/lib/report";

const numeric = "px-3 py-2 text-right tabular-nums";

export function AdTable({
  rows,
  currency,
  caption,
}: {
  rows: AdReportRow[];
  currency: string;
  caption: string;
}) {
  return (
    // Focusable so keyboard users can scroll the table sideways on narrow screens.
    <div
      role="region"
      aria-labelledby="ad-table-caption"
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800"
    >
      <table className="w-full min-w-[48rem] border-collapse text-sm">
        <caption id="ad-table-caption" className="px-3 py-3 text-left text-base font-semibold">
          {caption}
        </caption>
        <thead className="border-y border-zinc-200 text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-medium">
              Ad
            </th>
            {["Spend", "Leads", "Cost per lead", "Calls", "Shows", "Sales", "Revenue", "ROAS"].map(
              (h) => (
                <th key={h} scope="col" className="px-3 py-2 text-right font-medium">
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.ad_id ?? "unattributed"}
              className="border-b border-zinc-100 last:border-0 dark:border-zinc-900"
            >
              <th scope="row" className="px-3 py-2 text-left font-normal">
                {row.ad_id === null ? (
                  <>
                    <span className="font-medium">Unattributed</span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                      Not traced to an ad (organic, referral or unmatched email)
                    </span>
                  </>
                ) : (
                  <>
                    {/* Leads can name an ad before (or without) a Meta sync for it. */}
                    <span className="font-medium">{row.ad_name ?? `Ad ${row.ad_id}`}</span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                      {row.campaign_name ?? "No spend synced from Meta for this ad"}
                    </span>
                  </>
                )}
              </th>
              <td className={numeric}>{formatMoney(row.spend_cents, currency)}</td>
              <td className={numeric}>{formatCount(row.leads)}</td>
              <td className={numeric}>
                {/* No recorded spend (unattributed, or not synced yet): $0 per lead would mislead. */}
                {formatOptionalMoney(
                  row.spend_cents > 0 ? ratio(row.spend_cents, row.leads) : null,
                  currency,
                )}
              </td>
              <td className={numeric}>{formatCount(row.calls_booked)}</td>
              <td className={numeric}>{formatCount(row.calls_showed)}</td>
              <td className={numeric}>{formatCount(row.sales)}</td>
              <td className={numeric}>{formatMoney(row.revenue_cents, currency)}</td>
              <td className={numeric}>
                {formatMultiple(ratio(row.revenue_cents, row.spend_cents))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
