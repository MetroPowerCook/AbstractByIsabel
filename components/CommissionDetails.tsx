import { site } from "@/lib/site";

/** Key facts about commissions, laid out like a gallery spec sheet. Edit the values in lib/site.ts. */
export function CommissionDetails() {
  const rows = [
    { label: "Turnaround", value: site.commission.turnaround },
    { label: "Sizes", value: site.commission.sizes },
    { label: "Starting at", value: site.commission.startingAt },
  ];
  return (
    <dl className="spec-list">
      {rows.map((r) => (
        <div key={r.label}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}
