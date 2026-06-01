import { useUser } from "@clerk/react";
import { useLocation } from "wouter";
import { useGetDashboardSummary, useGetRecentListings, useGetEbayAccount, useListListings } from "@workspace/api-client-react";
import { Car, Layers, ClipboardList, Plus, Settings, CheckCircle, XCircle, Clock, WifiOff, BarChart2 } from "lucide-react";
import { InstallAppButton } from "@/components/install-app-button";
import { useCountUp } from "@/hooks/use-count-up";

function CountStat({ value, className }: { value: number; className?: string }) {
  const n = useCountUp(value, 900);
  return <span className={className}>{n.toLocaleString()}</span>;
}

const navItems = [
  { label: "Settings", icon: Settings, href: "/my-account", description: "Profile & settings" },
  { label: "Reports", icon: BarChart2, href: "/reports", description: "Sales & financial analytics" },
  { label: "My Collection", icon: Layers, href: "/collection", description: "Manage your vehicles" },
  { label: "Add Vehicle", icon: Car, href: "/add-vehicle", description: "Add to collection" },
  { label: "Begin Listing", icon: Plus, href: "/begin-listing", description: "Create a new listing" },
  { label: "Listings", icon: ClipboardList, href: "/active-listings", description: "View all your listings" },
];

function StatusIcon({ status }: { status: string }) {
  if (status === "success") return <CheckCircle className="w-4 h-4 text-green-500" />;
  if (status === "failed") return <XCircle className="w-4 h-4 text-red-500" />;
  return <Clock className="w-4 h-4 text-yellow-500" />;
}

export default function Dashboard() {
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: recentListings, isLoading: listingsLoading } = useGetRecentListings({ limit: 5 });
  const { data: ebayAccount } = useGetEbayAccount();
  const { data: draftListings } = useListListings({ status: "draft" as any });
  const draftCount = draftListings?.length ?? 0;

  const firstName = user?.firstName ?? user?.fullName?.split(" ")[0] ?? "there";

  return (
    <div className="min-h-screen bg-background fade-in">
      {/* Header */}
      <header className="glass-panel sticky top-0 z-50 px-4 sm:px-6 py-4 border-b">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs text-muted-foreground font-medium uppercase tracking-widest">Auto Listing Pro</p>
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">Hello, {firstName}</h1>
            </div>
            <div className="flex items-center flex-shrink-0">
              <InstallAppButton />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* eBay username link when linked */}
            {summary?.ebayLinked && ebayAccount ? (
              <a
                href="https://www.ebay.com/sh/ovw"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 group"
              >
                <span className="text-foreground text-xs font-medium underline underline-offset-2 decoration-foreground/50 group-hover:decoration-foreground">
                  {(ebayAccount as any).ebayUsername}
                </span>
              </a>
            ) : !summary?.ebayLinked ? (
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <WifiOff className="w-4 h-4" />
                <span>eBay Not Linked</span>
              </div>
            ) : null}
            {/* User avatar — Clerk profile photo (Google/Apple/etc.) */}
            {user?.imageUrl ? (
              <img
                src={user.imageUrl}
                alt={user.fullName ?? "Profile"}
                className="w-8 h-8 rounded-full object-cover flex-shrink-0 ring-2 ring-white/20"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold flex-shrink-0 ring-2 ring-white/20">
                {(user?.firstName?.charAt(0) ?? user?.fullName?.charAt(0) ?? "U").toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 pb-28 space-y-8">
        {/* Stats */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Overview</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {summaryLoading ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl skeleton-shimmer" />
            )) : <>
              <div className="bg-card rounded-2xl p-5 border shadow-sm">
                <p className="text-xs text-muted-foreground mb-1">Vehicles</p>
                <CountStat value={summary?.totalVehicles ?? 0} className="text-3xl font-semibold" />
              </div>
              <div className="bg-card rounded-2xl p-5 border shadow-sm">
                <p className="text-xs text-muted-foreground mb-1">Listings</p>
                <CountStat value={summary?.totalListings ?? 0} className="text-3xl font-semibold" />
              </div>
              <div className="bg-card rounded-2xl p-5 border shadow-sm">
                <p className="text-xs text-muted-foreground mb-1">Successful</p>
                <CountStat value={summary?.successfulListings ?? 0} className="text-3xl font-semibold text-green-600" />
              </div>
              <div className="bg-card rounded-2xl p-5 border shadow-sm">
                <p className="text-xs text-muted-foreground mb-1">Pending</p>
                <CountStat value={summary?.pendingListings ?? 0} className="text-3xl font-semibold text-yellow-600" />
              </div>
            </>}
          </div>
        </section>

        {/* Navigation Cards */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest mb-4">Navigate</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isPrimary = item.label === "Begin Listing";
              const showDraftBadge = item.label === "Listings" && draftCount > 0;
              return (
                <button
                  key={item.href}
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s/g, "-")}`}
                  onClick={() => setLocation(item.href)}
                  className={`relative group text-left rounded-2xl p-5 border transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${
                    isPrimary
                      ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90"
                      : "bg-card hover:bg-muted/30"
                  }`}
                >
                  {showDraftBadge && (
                    <span className="absolute top-3 right-3 bg-amber-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                      {draftCount}
                    </span>
                  )}
                  <Icon className={`w-6 h-6 mb-3 ${isPrimary ? "text-primary-foreground" : "text-primary"}`} />
                  <p className="font-semibold text-sm">{item.label}</p>
                  <p className={`text-xs mt-0.5 ${isPrimary ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {item.description}
                    {showDraftBadge && <span className="ml-1 text-amber-500 font-medium">{draftCount} draft{draftCount > 1 ? "s" : ""}</span>}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Listings */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-widest">Recent Activity</h2>
            <button onClick={() => setLocation("/active-listings")} className="text-xs text-primary font-medium hover:underline">
              View all
            </button>
          </div>
          <div className="space-y-2">
            {listingsLoading ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl skeleton-shimmer" />
            )) : recentListings?.length === 0 ? (
              <div className="bg-card rounded-2xl border p-8 text-center">
                <ClipboardList className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No listings yet. Start by adding a vehicle.</p>
              </div>
            ) : recentListings?.map((listing) => (
              <div
                key={listing.id}
                data-testid={`listing-row-${listing.id}`}
                className="bg-card rounded-xl border px-4 py-3 flex items-center gap-4"
              >
                {listing.primaryImageUrl ? (
                  <img src={listing.primaryImageUrl} className="w-10 h-10 rounded-lg object-cover bg-muted" />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                    <Car className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{listing.title}</p>
                  <p className="text-xs text-muted-foreground">{listing.listingNumber}</p>
                </div>
                <StatusIcon status={listing.status} />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
