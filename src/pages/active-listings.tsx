import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  useListListings,
  useListEbayListings,
  useEndListing,
  useDeleteListing,
  useSubmitListing,
  getListListingsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, House, Car, CheckCircle, XCircle, Clock, FileText,
  Pencil, Ban, Trash2, MoreVertical, ExternalLink, Search, RotateCw, AlertTriangle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { usePullToRefresh, PullToRefreshIndicator } from "@/hooks/use-pull-to-refresh";

const tabs = [
  { label: "All",     value: "all"     },
  { label: "Draft",   value: "draft"   },
  { label: "Success", value: "success" },
  { label: "Pending", value: "pending" },
  { label: "Failed",  value: "failed"  },
  { label: "Ended",   value: "ended"   },
];

function StatusIcon({ status }: { status: string }) {
  if (status === "success") return <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />;
  if (status === "failed") return <XCircle className="w-5 h-5 text-red-500 flex-shrink-0" />;
  if (status === "pending") return <Clock className="w-5 h-5 text-yellow-500 flex-shrink-0" />;
  if (status === "ended") return <Ban className="w-5 h-5 text-muted-foreground flex-shrink-0" />;
  return <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />;
}

export default function ActiveListings() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("all");
  const [source, setSource] = useState<"app" | "ebay">("app");
  const [search, setSearch] = useState("");
  const [endId, setEndId] = useState<number | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const { data: listings, isLoading, refetch } = useListListings({ status: activeTab as any });
  const { data: draftListings } = useListListings({ status: "draft" as any });
  const draftCount = draftListings?.length ?? 0;

  const {
    data: ebayData,
    isLoading: ebayLoading,
  } = useListEbayListings({ query: { enabled: source === "ebay" } as any });
  const endListing = useEndListing();
  const deleteListing = useDeleteListing();
  const submitListing = useSubmitListing();

  const { pullDistance, refreshing, threshold } = usePullToRefresh({
    onRefresh: async () => {
      await queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
    },
  });

  const filteredListings = useMemo(() => {
    if (!listings) return listings;
    const q = search.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter((l) => {
      const vehicle = [l.vehicleYear, l.vehicleMake, l.vehicleModel].filter(Boolean).join(" ").toLowerCase();
      return (
        l.title?.toLowerCase().includes(q) ||
        l.listingNumber?.toLowerCase().includes(q) ||
        l.sku?.toLowerCase().includes(q) ||
        vehicle.includes(q)
      );
    });
  }, [listings, search]);

  const filteredEbayListings = useMemo(() => {
    const items = ebayData?.listings ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (l) =>
        l.title?.toLowerCase().includes(q) ||
        l.ebayListingId?.toLowerCase().includes(q),
    );
  }, [ebayData, search]);

  function handleEnd(id: number) {
    endListing.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
        toast({ title: "Listing ended" });
        setEndId(null);
      },
      onError: () => toast({ title: "Error", description: "Could not end listing.", variant: "destructive" }),
    });
  }

  function handleDelete(id: number) {
    deleteListing.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
        toast({ title: "Listing deleted" });
        setDeleteId(null);
      },
      onError: () => toast({ title: "Error", description: "Could not delete listing.", variant: "destructive" }),
    });
  }

  function handleRetry(id: number) {
    submitListing.mutate({ id }, {
      onSuccess: (resp: any) => {
        queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
        if (resp?.status === "success") {
          toast({
            title: "Listing published",
            description: "Your listing is now live on eBay.",
          });
        } else {
          toast({
            title: "eBay rejected this listing",
            description: resp?.ebayError ?? "Unknown error from eBay.",
            variant: "destructive",
          });
        }
      },
      onError: (err: any) =>
        toast({
          title: "Retry failed",
          description: err?.data?.error ?? "Could not re-submit. Edit the listing and try again.",
          variant: "destructive",
        }),
    });
  }

  return (
    <div className="min-h-screen bg-background fade-in">
      <PullToRefreshIndicator pullDistance={pullDistance} refreshing={refreshing} threshold={threshold} />
      <header className="glass-panel sticky top-0 z-50 px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors" title="Home">
            <House className="w-5 h-5" />
          </button>
          <button data-testid="btn-back" onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors ml-3">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Management</p>
            <h1 className="text-xl font-semibold">Listings</h1>
          </div>

          {/* Source toggle: App-created vs all eBay listings */}
          <div className="flex gap-1 bg-muted/50 rounded-xl p-1 w-fit">
            <button
              data-testid="source-app"
              onClick={() => setSource("app")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                source === "app" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              App Listings
            </button>
            <button
              data-testid="source-ebay"
              onClick={() => setSource("ebay")}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                source === "ebay" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All eBay Listings
            </button>
          </div>
        </div>

        {/* Search + Tab bar */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              data-testid="input-search-listings"
              placeholder={source === "ebay" ? "Search title or item #…" : "Search title, vehicle, SKU, or #…"}
              className="pl-10 rounded-xl h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {source === "app" && (
            <div className="flex gap-1 bg-muted/50 rounded-xl p-1 w-fit overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.value}
                  data-testid={`tab-${tab.value}`}
                  onClick={() => setActiveTab(tab.value)}
                  className={`relative px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === tab.value ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                  {tab.value === "draft" && draftCount > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center bg-amber-500 text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 px-1">
                      {draftCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 pb-28">
        {source === "ebay" ? (
          ebayLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 skeleton-shimmer" />)}
            </div>
          ) : !ebayData?.linked ? (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <ExternalLink className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h3 className="font-semibold mb-1">eBay account not linked</h3>
              <p className="text-sm text-muted-foreground mb-4">Link your eBay account to see all of your live eBay listings here.</p>
              <Button variant="outline" className="rounded-xl" onClick={() => setLocation("/account")}>Go to My Account</Button>
            </div>
          ) : !ebayData?.available ? (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4 opacity-70" />
              <h3 className="font-semibold mb-1">eBay listings unavailable</h3>
              <p className="text-sm text-muted-foreground">We couldn't reach eBay to load your live listings right now. Please try again shortly.</p>
            </div>
          ) : filteredEbayListings.length === 0 ? (
            <div className="bg-card rounded-2xl border p-12 text-center">
              {search ? (
                <>
                  <Search className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
                  <h3 className="font-semibold mb-1">No matches</h3>
                  <p className="text-sm text-muted-foreground mb-4">No eBay listings match "{search}".</p>
                  <Button variant="outline" className="rounded-xl" onClick={() => setSearch("")}>Clear search</Button>
                </>
              ) : (
                <>
                  <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-semibold mb-1">No active eBay listings</h3>
                  <p className="text-sm text-muted-foreground">You have no live listings on your eBay account.</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground mb-2">{ebayData.total} live listing{ebayData.total === 1 ? "" : "s"} on your eBay account</p>
              {filteredEbayListings.map((listing) => (
                <div
                  key={listing.ebayListingId}
                  data-testid={`ebay-listing-row-${listing.ebayListingId}`}
                  className="group bg-card rounded-2xl border px-5 py-4 hover:shadow-sm transition-shadow"
                >
                  <div className="flex items-center gap-4">
                    {listing.imageUrl ? (
                      <img src={listing.imageUrl} className="w-14 h-14 rounded-xl object-cover bg-muted flex-shrink-0" />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                        <Car className="w-5 h-5 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="font-medium truncate">{listing.title}</p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="font-mono">{listing.ebayListingId}</span>
                        {listing.price != null && (
                          <span>{listing.currency === "USD" || !listing.currency ? "$" : `${listing.currency} `}{listing.price.toLocaleString()}</span>
                        )}
                        {listing.quantity != null && <span>Qty {listing.quantity}</span>}
                      </div>
                    </div>
                    {(listing.viewUrl || listing.ebayListingId) && (
                      <a
                        href={listing.viewUrl ?? `https://www.ebay.com/itm/${listing.ebayListingId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-8 w-8 rounded-xl hover:bg-muted transition-colors text-muted-foreground hover:text-primary"
                        title="View on eBay"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 skeleton-shimmer" />)}
          </div>
        ) : filteredListings?.length === 0 ? (
          search ? (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <Search className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h3 className="font-semibold mb-1">No matches</h3>
              <p className="text-sm text-muted-foreground mb-4">No listings match "{search}".</p>
              <Button variant="outline" className="rounded-xl" onClick={() => setSearch("")}>Clear search</Button>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-1">No listings yet</h3>
              <p className="text-sm text-muted-foreground">Start by creating a listing from your collection.</p>
            </div>
          )
        ) : (
          <div className="space-y-2">
            {filteredListings?.map((listing) => {
              const vehicleName = [listing.vehicleYear, listing.vehicleMake, listing.vehicleModel].filter(Boolean).join(" ");
              const isFailed = listing.status === "failed";
              const ebayError = (listing as any).ebayError as string | null | undefined;
              return (
              <div
                key={listing.id}
                data-testid={`listing-row-${listing.id}`}
                className="group bg-card rounded-2xl border px-5 py-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-center gap-4">
                  {listing.primaryImageUrl ? (
                    <img src={listing.primaryImageUrl} className="w-14 h-14 rounded-xl object-cover bg-muted flex-shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                      <Car className="w-5 h-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="font-medium truncate">{listing.title}</p>
                    {vehicleName && (
                      <p className="text-xs text-muted-foreground/80 font-normal truncate">{vehicleName}</p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono">{listing.listingNumber}</span>
                      {listing.price && <span>${listing.price.toLocaleString()}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusIcon status={listing.status} />
                    <span className="text-xs text-muted-foreground capitalize">{listing.status}</span>
                  </div>

                  {/* Action buttons (revealed on hover for desktop, always shown via menu) */}
                  <div className="hidden md:flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {isFailed && (
                      <Button
                        size="sm"
                        variant="ghost"
                        data-testid={`btn-retry-${listing.id}`}
                        onClick={() => handleRetry(listing.id)}
                        disabled={submitListing.isPending}
                        className="rounded-xl h-8 px-2 text-primary hover:bg-primary/10"
                        title="Retry submission to eBay"
                      >
                        <RotateCw className="w-4 h-4" />
                      </Button>
                    )}
                    {(listing as any).ebayListingId && (
                      <a
                        href={`https://www.ebay.com/itm/${(listing as any).ebayListingId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center h-8 w-8 rounded-xl hover:bg-muted transition-colors text-muted-foreground hover:text-primary"
                        title="View on eBay"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    {listing.status !== "ended" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        data-testid={`btn-edit-${listing.id}`}
                        onClick={() => setLocation(`/create-listing?listingId=${listing.id}`)}
                        className="rounded-xl h-8 px-2"
                        title="Edit listing"
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                    )}
                    {listing.status === "success" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        data-testid={`btn-end-${listing.id}`}
                        onClick={() => setEndId(listing.id)}
                        className="rounded-xl h-8 px-2"
                        title="End listing"
                      >
                        <Ban className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      data-testid={`btn-delete-${listing.id}`}
                      onClick={() => setDeleteId(listing.id)}
                      className="rounded-xl h-8 px-2 hover:bg-destructive/10 hover:text-destructive"
                      title="Delete listing"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* Mobile menu */}
                  <div className="md:hidden">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="ghost" className="rounded-xl h-8 w-8 p-0">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="rounded-xl">
                        {isFailed && (
                          <DropdownMenuItem onClick={() => handleRetry(listing.id)} className="text-primary">
                            <RotateCw className="w-4 h-4 mr-2" /> Retry submission
                          </DropdownMenuItem>
                        )}
                        {(listing as any).ebayListingId && (
                          <DropdownMenuItem asChild>
                            <a href={`https://www.ebay.com/itm/${(listing as any).ebayListingId}`} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="w-4 h-4 mr-2" /> View on eBay
                            </a>
                          </DropdownMenuItem>
                        )}
                        {listing.status !== "ended" && (
                          <DropdownMenuItem onClick={() => setLocation(`/create-listing?listingId=${listing.id}`)}>
                            <Pencil className="w-4 h-4 mr-2" /> Edit
                          </DropdownMenuItem>
                        )}
                        {listing.status === "success" && (
                          <DropdownMenuItem onClick={() => setEndId(listing.id)}>
                            <Ban className="w-4 h-4 mr-2" /> End listing
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => setDeleteId(listing.id)} className="text-destructive">
                          <Trash2 className="w-4 h-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Failed listing — show eBay error reason */}
                {isFailed && ebayError && (
                  <div className="mt-3 ml-[72px] flex items-start gap-2 text-xs bg-destructive/5 border border-destructive/20 rounded-xl px-3 py-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-destructive flex-shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold text-destructive">eBay rejected this listing</p>
                      <p className="text-destructive/80 break-words">{ebayError}</p>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </main>

      {/* End confirmation */}
      <AlertDialog open={endId !== null} onOpenChange={() => setEndId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>End this listing?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the listing as ended in your records and attempt to withdraw the offer on eBay if linked. The listing won't be deleted — it'll move to the Ended tab.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl" onClick={() => endId !== null && handleEnd(endId)}>
              {endListing.isPending ? "Ending..." : "End Listing"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this listing?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the listing from your records. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction className="rounded-xl bg-destructive hover:bg-destructive/90" onClick={() => deleteId !== null && handleDelete(deleteId)}>
              {deleteListing.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
