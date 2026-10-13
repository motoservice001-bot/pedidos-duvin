import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function toIsoStart(d?: string) {
  return d ? new Date(`${d}T00:00:00`).toISOString() : undefined;
}
export function toIsoEnd(d?: string) {
  return d ? new Date(`${d}T23:59:59.999`).toISOString() : undefined;
}

export function formatBRL(n: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n || 0);
}

export function RangeFilter({
  from,
  to,
  onChange,
}: {
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
}) {
  const today = ymd(new Date());
  const daysAgo = (n: number) => ymd(new Date(Date.now() - (n - 1) * 86400000));
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs text-muted-foreground">
        De
        <Input type="date" value={from ?? ""} onChange={(e) => onChange(e.target.value || undefined, to)} />
      </label>
      <label className="grid gap-1 text-xs text-muted-foreground">
        Até
        <Input type="date" value={to ?? ""} onChange={(e) => onChange(from, e.target.value || undefined)} />
      </label>
      <Button variant="outline" size="sm" onClick={() => onChange(daysAgo(7), today)}>7 dias</Button>
      <Button variant="outline" size="sm" onClick={() => onChange(daysAgo(30), today)}>30 dias</Button>
      <Button variant="outline" size="sm" onClick={() => onChange(daysAgo(90), today)}>90 dias</Button>
      <Button variant="outline" size="sm" onClick={() => onChange(undefined, undefined)}>Todos</Button>
    </div>
  );
}

export function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-serif text-2xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
