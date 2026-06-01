import { useState } from "react";
import { useLocation } from "wouter";
import { useGetReportsSummary } from "@workspace/api-client-react";
import {
  AreaChart, Area,
  BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  ArrowLeft, House, TrendingUp, TrendingDown, DollarSign,
  BarChart2, CheckCircle, Clock, Percent,
  ShoppingCart, Receipt, Wallet, Truck, Package,
  Wifi, WifiOff, ListX, Activity, AlertTriangle, RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const PERIODS = [
  { label: "30D", value: "30d" },
  { label: "90D", value: "90d" },
  { label: "6M",  value: "6m"  },
  { label: "1Y",  value: "1y"  },
  { label: "All", value: "all" },
  { label: "Custom", value: "custom" },
] as const;

type Period = typeof PERIODS[number]["value"];

function fmt(n: number) {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtInt(n: number) {
  return n.toLocaleString("en-US");
}
function r2(n: number) {
  return Math.round(n * 100) / 100;
}

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  color?: string;
  trend?: "up" | "down";
}

function StatCard({ label, value, sub, icon: Icon, color = "text-foreground", trend }: StatCardProps) {
  return (
    <div className="bg-card rounded-2xl border p-4 shadow-sm flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground uppercase tracking-widest font-medium">{label}</span>
        <Icon className={`w-4 h-4 ${color} opacity-70`} />
      </div>
      <div className={`text-2xl font-semibold tracking-tight ${color}`}>{value}</div>
      {sub && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {trend === "up"   && <TrendingUp   className="w-3 h-3 text-green-500" />}
          {trend === "down" && <TrendingDown  className="w-3 h-3 text-red-500" />}
          {sub}
        </div>
      )}
    </div>
  );
}

/* ── Tooltips ─────────────────────────────────────────────────────────────── */

const TooltipRevenue = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-xl px-4 py-3 shadow-lg text-sm space-y-1">
      <p className="font-semibold">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>Revenue: ${fmt(p.value)}</p>
      ))}
    </div>
  );
};

const TooltipShipping = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-xl px-4 py-3 shadow-lg text-sm space-y-1">
      <p className="font-semibold">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.dataKey === "shipping"  && `Collected: $${fmt(p.value)}`}
          {p.dataKey === "labelCost" && `Label Cost: $${fmt(p.value)}`}
        </p>
      ))}
    </div>
  );
};

const TooltipListings = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-xl px-4 py-3 shadow-lg text-sm space-y-1">
      <p className="font-semibold">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }}>
          {p.dataKey === "listed" ? `Listed: ${p.value}` : `Sold: ${p.value}`}
        </p>
      ))}
    </div>
  );
};

const TooltipPie = ({ active, payload }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border rounded-xl px-4 py-3 shadow-lg text-sm">
      <p style={{ color: payload[0].payload.color }} className="font-semibold">{payload[0].name}</p>
      <p>${fmt(payload[0].value)}</p>
    </div>
  );
};

function EmptyChart({ icon: Icon, label }: { icon: React.ElementType; label: string }) {
  return (
    <div className="h-48 flex flex-col items-center justify-center gap-2 text-muted-foreground">
      <Icon className="w-10 h-10 opacity-30" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

/* ── Main ─────────────────────────────────────────────────────────────────── */
export default function Reports() {
  const [, setLocation] = useLocation();
  const [period, setPeriod] = useState<Period>("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const isCustomReady = period === "custom" && !!startDate && !!endDate;
  const queryEnabled = period !== "custom" || isCustomReady;

  const { data, isLoading, isError, refetch } = useGetReportsSummary(
    {
      period,
      ...(period === "custom" && startDate ? { startDate } : {}),
      ...(period === "custom" && endDate   ? { endDate   } : {}),
    },
    { query: { staleTime: 60_000, enabled: queryEnabled } as any }
  );

  const noData     = !isLoading && (data?.totalListings ?? 0) === 0 && (data?.soldListings ?? 0) === 0;
  const ebayLinked = data?.ebayLinked ?? false;
  const hasShipping = (data?.shippingCosts ?? 0) > 0 || (data?.actualShippingCosts ?? 0) > 0;

  /* Pie data */
  const netVal  = Math.max(0, data?.estimatedNet   ?? 0);
  const feesVal = Math.max(0, data?.estimatedFees  ?? 0);
  const shipCollected = Math.max(0, data?.shippingCosts ?? 0);
  const shipCost      = Math.max(0, data?.actualShippingCosts ?? 0);
  const pieData = [
    { name: "Net Revenue",         value: r2(netVal),        color: "#10b981" },
    { name: "eBay Fees",           value: r2(feesVal),       color: "#f97316" },
    { name: "Shipping Collected",  value: r2(shipCollected), color: "#0ea5e9" },
    { name: "Shipping Costs",      value: r2(shipCost),      color: "#a855f7" },
  ].filter((d) => d.value > 0);

  const sellThrough = data?.sellThroughRate ?? 0;

  return (
    <div className="min-h-screen bg-background fade-in">

      {/* ── Header ── */}
      <header className="glass-panel sticky top-0 z-50 px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors" title="Home">
            <House className="w-5 h-5" />
          </button>
          <button data-testid="btn-back" onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors ml-3">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Analytics</p>
            <h1 className="text-xl font-semibold">Reports</h1>
          </div>

          {!isLoading && (
            <div className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border ${
              ebayLinked
                ? "text-green-600 border-green-200 bg-green-50 dark:bg-green-950/30"
                : "text-muted-foreground border-border bg-muted/30"
            }`}>
              {ebayLinked ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {ebayLinked ? "Live eBay Data" : "Estimated Data"}
            </div>
          )}

          <div className="flex gap-1 bg-muted/50 rounded-xl p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  period === p.value ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {period === "custom" && (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground font-medium">From</span>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-xs border rounded-lg px-2.5 py-1.5 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <span className="text-xs text-muted-foreground font-medium">to</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-xs border rounded-lg px-2.5 py-1.5 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {!isCustomReady && (
              <span className="text-xs text-muted-foreground italic">Select both dates to load data</span>
            )}
          </div>
        )}
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 pb-28 space-y-8">

        {isError && (
          <div className="bg-card rounded-2xl border border-destructive/30 p-8 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-destructive mx-auto" />
            <h3 className="font-semibold">Couldn't load reports</h3>
            <p className="text-sm text-muted-foreground">There was a problem fetching analytics data. Check your connection and try again.</p>
            <Button onClick={() => refetch()} className="rounded-xl gap-2 mt-2">
              <RefreshCw className="w-4 h-4" /> Retry
            </Button>
          </div>
        )}
        {!isError && (
          <div className="space-y-8">

        {/* ── KPI Grid — Row 1: money flow, Row 2: performance ── */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Performance Overview</h2>
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">

              {/* ── Row 1: money flow ── */}
              <StatCard
                label="Revenue"
                value={`$${fmt(data?.totalRevenue ?? 0)}`}
                icon={DollarSign}
                color="text-green-600"
                sub={ebayLinked ? "actual sale prices" : "listed price × sold"}
                trend="up"
              />
              <StatCard
                label={ebayLinked ? "eBay Fees" : "Est. eBay Fees"}
                value={`$${fmt(data?.estimatedFees ?? 0)}`}
                icon={Receipt}
                color="text-orange-600"
                sub={ebayLinked ? "actual marketplace fees" : "13.25% FVF + insertion"}
                trend="down"
              />
              <StatCard
                label="Sell-Through"
                value={`${sellThrough}%`}
                icon={Percent}
                color={sellThrough >= 50 ? "text-green-600" : "text-yellow-600"}
                sub="sold ÷ total listed"
              />
              <StatCard
                label="Shipping Collected"
                value={`$${fmt(data?.shippingCosts ?? 0)}`}
                icon={Truck}
                color="text-sky-600"
                sub={ebayLinked ? "buyer-paid shipping" : "link eBay to track"}
              />
              <StatCard
                label="Shipping Costs"
                value={`$${fmt(data?.actualShippingCosts ?? 0)}`}
                icon={Package}
                color="text-purple-600"
                sub={
                  !ebayLinked
                    ? "link eBay to track"
                    : data?.labelCostsAvailable
                      ? "eBay label purchases"
                      : "eBay finances access pending"
                }
                trend="down"
              />

              {/* ── Row 2: performance counts ── */}
              <StatCard
                label="Total Listings"
                value={fmtInt(
                  data?.ebayActiveListingCount != null
                    ? data.ebayActiveListingCount
                    : data?.allTimeListings ?? 0,
                )}
                icon={BarChart2}
                color="text-primary"
                sub={
                  data?.ebayActiveListingCount != null
                    ? "all live eBay listings"
                    : "all time (app)"
                }
              />
              <StatCard
                label="Active Listings"
                value={fmtInt(data?.activeListings ?? 0)}
                icon={Activity}
                color="text-blue-600"
                sub="currently live on eBay"
              />
              <StatCard
                label="Sold Items"
                value={fmtInt(data?.soldListings ?? 0)}
                icon={CheckCircle}
                color="text-green-600"
                sub={ebayLinked ? "real eBay orders" : "in period"}
              />
              <StatCard
                label="Ended Listings"
                value={fmtInt(data?.endedListings ?? 0)}
                icon={ListX}
                color={(data?.endedListings ?? 0) > 0 ? "text-red-500" : "text-muted-foreground"}
                sub="manually ended by you"
              />
              <StatCard
                label="Avg Sale Price"
                value={`$${fmt(data?.avgSalePrice ?? 0)}`}
                icon={ShoppingCart}
                color="text-blue-600"
                sub="per sold item"
              />
            </div>
          )}
        </section>

        {/* ── Revenue Over Time ── */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Revenue Over Time</h2>
          <div className="bg-card rounded-2xl border p-6 shadow-sm">
            {isLoading ? <Skeleton className="h-52 w-full rounded-xl" />
              : noData  ? <EmptyChart icon={TrendingUp} label="No revenue data yet for this period" />
              : (
                <ResponsiveContainer width="100%" height={210}>
                  <AreaChart data={data?.chartData ?? []} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="hsl(var(--primary))" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}    />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={58} />
                    <Tooltip content={<TooltipRevenue />} />
                    <Area type="monotone" dataKey="revenue" name="Revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#revGrad)" dot={{ fill: "hsl(var(--primary))", r: 3 }} activeDot={{ r: 5 }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
          </div>
        </section>

        {/* ── Shipping Collected vs Label Cost ── */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">
            Shipping Collected vs Shipping Costs
          </h2>
          <div className="bg-card rounded-2xl border p-6 shadow-sm">
            {isLoading ? <Skeleton className="h-52 w-full rounded-xl" />
              : !ebayLinked ? (
                <div className="h-48 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                  <Package className="w-10 h-10 opacity-30" />
                  <p className="text-sm">Connect eBay in My Account to track real shipping vs label costs</p>
                </div>
              ) : !hasShipping ? <EmptyChart icon={Truck} label="No shipping data yet for this period" />
              : (
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart data={data?.chartData ?? []} margin={{ top: 4, right: 4, left: 4, bottom: 0 }} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={52} />
                    <Tooltip content={<TooltipShipping />} />
                    <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 12 }} />
                    <Bar dataKey="shipping"  name="Collected"     fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="labelCost" name="Shipping Cost" fill="#a855f7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
          </div>
        </section>

        {/* ── Listed vs Sold + Cost Breakdown ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          <section>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Listed vs Sold</h2>
            <div className="bg-card rounded-2xl border p-6 shadow-sm">
              {isLoading ? <Skeleton className="h-48 w-full rounded-xl" />
                : noData  ? <EmptyChart icon={BarChart2} label="No listing data yet" />
                : (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={data?.chartData ?? []} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barGap={2}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={24} />
                      <Tooltip content={<TooltipListings />} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                      <Bar dataKey="listed" name="Listed" fill="hsl(var(--primary) / 0.25)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="sold"   name="Sold"   fill="hsl(var(--primary))"        radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Cost Breakdown</h2>
            <div className="bg-card rounded-2xl border p-6 shadow-sm flex flex-col">
              {isLoading ? <Skeleton className="h-48 w-full rounded-xl" />
                : noData || pieData.length === 0
                ? <EmptyChart icon={Receipt} label="No financial data yet" />
                : (
                  <>
                    <ResponsiveContainer width="100%" height={170}>
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={48} outerRadius={76} paddingAngle={3} dataKey="value">
                          {pieData.map((e) => <Cell key={e.name} fill={e.color} />)}
                        </Pie>
                        <Tooltip content={<TooltipPie />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 mt-2">
                      {pieData.map((d) => (
                        <div key={d.name} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                          {d.name}: <span className="font-semibold text-foreground">${fmt(d.value)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
            </div>
          </section>
        </div>

        {/* ── Financial Breakdown Table ── */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Financial Breakdown</h2>
          <div className="bg-card rounded-2xl border shadow-sm divide-y divide-border">
            {[
              { label: "Gross Revenue",          value: `$${fmt(data?.totalRevenue           ?? 0)}`, icon: DollarSign,  color: "text-green-600" },
              { label: "Shipping Collected",      value: `+$${fmt(data?.shippingCosts         ?? 0)}`, icon: Truck,       color: "text-sky-600"   },
              { label: "Shipping Costs (labels)", value: `−$${fmt(data?.actualShippingCosts   ?? 0)}`, icon: Package,     color: "text-purple-600" },
              { label: ebayLinked ? "eBay Marketplace Fees" : "Est. eBay Fees (13.25%)", value: `−$${fmt(data?.estimatedFees ?? 0)}`, icon: Receipt, color: "text-orange-600" },
              { label: "Est. Net Proceeds",       value: `$${fmt(data?.estimatedNet           ?? 0)}`, icon: Wallet,      color: (data?.estimatedNet ?? 0) >= 0 ? "text-emerald-600" : "text-red-500" },
              { label: "Avg Sale Price",          value: `$${fmt(data?.avgSalePrice           ?? 0)}`, icon: ShoppingCart, color: "text-blue-600" },
              { label: "Sell-Through Rate",       value: `${sellThrough}%`,                            icon: Percent,     color: "text-foreground" },
              { label: "Total Listings (all time)", value: fmtInt(data?.allTimeListings       ?? 0),  icon: BarChart2,   color: "text-foreground" },
              { label: "Active Listings",         value: fmtInt(data?.activeListings          ?? 0),  icon: Activity,    color: "text-blue-600"   },
              { label: "Sold",                    value: fmtInt(data?.soldListings            ?? 0),  icon: CheckCircle, color: "text-green-600"  },
              { label: "Ended (by you)",          value: fmtInt(data?.endedListings           ?? 0),  icon: ListX,       color: "text-red-500"    },
              { label: "Pending",                 value: fmtInt(data?.pendingListings         ?? 0),  icon: Clock,       color: "text-yellow-600" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="flex items-center justify-between px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${color} opacity-80`} />
                  <span className="text-sm text-muted-foreground">{label}</span>
                </div>
                <span className={`text-sm font-semibold ${color}`}>{isLoading ? "—" : value}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3 text-center">
            {ebayLinked
              ? "Sale prices, shipping, label costs, and fees sourced directly from your linked eBay account."
              : "eBay not connected — figures estimated. Connect eBay in My Account for real order data."}
          </p>
        </section>
          </div>
        )}

      </main>
    </div>
  );
}
