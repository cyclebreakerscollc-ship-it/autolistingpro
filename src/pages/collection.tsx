import { useState } from "react";
import { useLocation } from "wouter";
import {
  useListVehicles, useDeleteVehicle, useUpdateVehicle,
  getListVehiclesQueryKey, useListVehicleMakes, getListVehicleMakesQueryKey,
  useGetVehicleProfitability, useListListings,
} from "@workspace/api-client-react";
import { usePullToRefresh, PullToRefreshIndicator } from "@/hooks/use-pull-to-refresh";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, House, Plus, Search, Pencil, Trash2, Package,
  Sparkles, Loader2, ChevronRight, DollarSign,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const conditionColors: Record<string, string> = {
  Excellent: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  Good: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  Fair: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  Poor: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

type EditFields = {
  year: string; make: string; model: string; submodel: string;
  vin: string; engineSize: string; engineType: string;
  transmission: string; driveType: string; mileage: string;
  color: string; condition: string; damageIssues: string;
  stock: string; purchaseCost: string;
};

const emptyEdit = (): EditFields => ({
  year: "", make: "", model: "", submodel: "", vin: "",
  engineSize: "", engineType: "", transmission: "", driveType: "",
  mileage: "", color: "", condition: "Good", damageIssues: "", stock: "", purchaseCost: "",
});

function vehicleToEdit(v: any): EditFields {
  return {
    year: v.year != null ? String(v.year) : "",
    make: v.make ?? "", model: v.model ?? "", submodel: v.submodel ?? "",
    vin: v.vin ?? "", engineSize: v.engineSize ?? "", engineType: v.engineType ?? "",
    transmission: v.transmission ?? "", driveType: v.driveType ?? "",
    mileage: v.mileage != null ? String(v.mileage) : "",
    color: v.color ?? "", condition: v.condition ?? "Good",
    damageIssues: v.damageIssues ?? "", stock: v.stock ?? "",
    purchaseCost: v.purchaseCost != null ? String(v.purchaseCost) : "",
  };
}

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex justify-between items-baseline gap-4 py-2 border-b last:border-0">
      <span className="text-sm text-muted-foreground flex-shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}

export default function Collection() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [filterMake, setFilterMake] = useState<string>("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // Detail view
  const [detailVehicle, setDetailVehicle] = useState<any>(null);

  // Per-vehicle listings sheet
  const [listingsVehicle, setListingsVehicle] = useState<any>(null);

  // Edit sheet
  const [editVehicleId, setEditVehicleId] = useState<number | null>(null);
  const [editVehicleName, setEditVehicleName] = useState("");
  const [fields, setFields] = useState<EditFields>(emptyEdit());
  const [decoding, setDecoding] = useState(false);

  const { data: vehicles, isLoading } = useListVehicles({ search: search || undefined, make: filterMake || undefined });
  const { data: makes } = useListVehicleMakes();
  const { data: allListings } = useListListings({});

  const listListingsKeyAll = ["/api/listings"] as const;
  const deleteVehicleMutation = useDeleteVehicle();
  const updateVehicleMutation = useUpdateVehicle();

  // Group listings by vehicleId → counts per status
  const listingCounts = (() => {
    const map: Record<number, { active: number; draft: number; pending: number; failed: number; ended: number; total: number }> = {};
    (allListings ?? []).forEach((l: any) => {
      if (l.vehicleId == null) return;
      const id = l.vehicleId as number;
      if (!map[id]) map[id] = { active: 0, draft: 0, pending: 0, failed: 0, ended: 0, total: 0 };
      map[id].total += 1;
      if (l.status === "success") map[id].active += 1;
      else if (l.status === "draft") map[id].draft += 1;
      else if (l.status === "pending") map[id].pending += 1;
      else if (l.status === "failed") map[id].failed += 1;
      else if (l.status === "ended") map[id].ended += 1;
    });
    return map;
  })();

  const { pullDistance, refreshing, threshold } = usePullToRefresh({
    onRefresh: async () => {
      // Refresh both vehicles AND all listing queries (badges depend on them)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() }),
        queryClient.invalidateQueries({ queryKey: listListingsKeyAll as unknown as readonly unknown[] }),
      ]);
    },
  });

  function set(key: keyof EditFields, val: string) {
    setFields((f) => ({ ...f, [key]: val }));
  }

  function handleDelete(id: number) {
    deleteVehicleMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListVehicleMakesQueryKey() });
        toast({ title: "Vehicle deleted" });
        setDeleteId(null);
        setDetailVehicle(null);
      },
      onError: () => toast({ title: "Error", description: "Could not delete vehicle.", variant: "destructive" }),
    });
  }

  function openDetail(vehicle: any) {
    setDetailVehicle(vehicle);
  }

  function openEdit(vehicle: any) {
    setDetailVehicle(null);
    setEditVehicleId(vehicle.id);
    setEditVehicleName(`${vehicle.year} ${vehicle.make} ${vehicle.model}`);
    setFields(vehicleToEdit(vehicle));
  }

  async function handleDecodeVin() {
    const vin = fields.vin.trim();
    if (!vin) { toast({ title: "Enter a VIN first", variant: "destructive" }); return; }
    if (vin.length < 11) { toast({ title: "VIN too short", description: "VIN must be at least 11 characters.", variant: "destructive" }); return; }
    setDecoding(true);
    try {
      const resp = await fetch(`/api/vehicles/decode-vin/${encodeURIComponent(vin)}`, { credentials: "include" });
      if (!resp.ok) throw new Error();
      const result = await resp.json();
      const updates: Partial<EditFields> = {};
      const filled: string[] = [];
      const setIf = (k: keyof EditFields, v: any) => {
        if (v !== null && v !== undefined && v !== "") { updates[k] = String(v); filled.push(k); }
      };
      setIf("year", result.year); setIf("make", result.make); setIf("model", result.model);
      setIf("submodel", result.submodel); setIf("engineSize", result.engineSize);
      setIf("engineType", result.engineType); setIf("transmission", result.transmission);
      setIf("driveType", result.driveType);
      if (filled.length === 0) {
        toast({ title: "No data found", description: "Couldn't decode this VIN.", variant: "destructive" });
      } else {
        setFields((f) => ({ ...f, ...updates }));
        toast({ title: "VIN decoded", description: `Auto-filled ${filled.length} field${filled.length === 1 ? "" : "s"}.` });
      }
    } catch { toast({ title: "Decode failed", description: "Couldn't reach the VIN service.", variant: "destructive" }); }
    finally { setDecoding(false); }
  }

  function handleSaveEdit() {
    if (!editVehicleId) return;
    const yearNum = parseInt(fields.year);
    if (!fields.make.trim() || !fields.model.trim() || isNaN(yearNum)) {
      toast({ title: "Year, make, and model are required.", variant: "destructive" }); return;
    }
    updateVehicleMutation.mutate(
      {
        id: editVehicleId,
        data: {
          year: yearNum, make: fields.make.trim(), model: fields.model.trim(),
          submodel: fields.submodel.trim() || null, vin: fields.vin.trim() || null,
          engineSize: fields.engineSize.trim() || null, engineType: fields.engineType.trim() || null,
          transmission: fields.transmission.trim() || null, driveType: fields.driveType.trim() || null,
          mileage: fields.mileage !== "" ? parseInt(fields.mileage) : null,
          color: fields.color.trim() || null, condition: fields.condition,
          damageIssues: fields.damageIssues.trim() || null, stock: fields.stock.trim() || null,
          purchaseCost: fields.purchaseCost !== "" ? parseFloat(fields.purchaseCost) : null,
        } as any,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListVehicleMakesQueryKey() });
          toast({ title: "Vehicle updated" });
          setEditVehicleId(null);
        },
        onError: () => toast({ title: "Error", description: "Could not update vehicle.", variant: "destructive" }),
      }
    );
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
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Inventory</p>
            <h1 className="text-xl font-semibold">My Collection</h1>
          </div>
          <Button size="sm" onClick={() => setLocation("/add-vehicle")} className="rounded-xl" data-testid="btn-add-vehicle">
            <Plus className="w-4 h-4 mr-1" /> Add Vehicle
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8 pb-28 space-y-6">
        {/* Search & Filter */}
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              data-testid="input-search"
              placeholder="Search vehicles..."
              className="pl-10 rounded-xl"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {makes && makes.length > 0 && (
            <Select value={filterMake || "all"} onValueChange={(v) => setFilterMake(v === "all" ? "" : v)}>
              <SelectTrigger className="w-40 rounded-xl" data-testid="select-filter-make">
                <SelectValue placeholder="All Makes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Makes</SelectItem>
                {makes.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Vehicle List */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 skeleton-shimmer" />)}
          </div>
        ) : vehicles?.length === 0 ? (
          (search || filterMake) ? (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <Search className="w-10 h-10 text-muted-foreground mx-auto mb-4 opacity-40" />
              <h3 className="font-semibold mb-1">No results</h3>
              <p className="text-sm text-muted-foreground mb-4">No vehicles match your current search or filter.</p>
              <Button variant="outline" className="rounded-xl" onClick={() => { setSearch(""); setFilterMake(""); }}>
                Clear Filters
              </Button>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border p-12 text-center">
              <Package className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="font-semibold mb-1">No vehicles yet</h3>
              <p className="text-sm text-muted-foreground mb-4">Add your first vehicle to get started.</p>
              <Button onClick={() => setLocation("/add-vehicle")} className="rounded-xl">Add Vehicle</Button>
            </div>
          )
        ) : (
          <div className="space-y-3">
            {vehicles?.map((v) => (
              <div
                key={v.id}
                data-testid={`vehicle-card-${v.id}`}
                onClick={() => openDetail(v)}
                className="group bg-card rounded-2xl border px-5 py-4 flex items-center gap-4 hover:shadow-md hover:border-primary/30 transition-all cursor-pointer"
              >
                <div className="flex-1 min-w-0">
                  {/* Stock number — prominent, same weight as title */}
                  {v.stock && (
                    <p className="text-[11px] font-semibold text-primary uppercase tracking-widest mb-0.5">
                      Stock #{v.stock}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-base">{v.year} {v.make} {v.model}</p>
                    {v.submodel && <span className="text-sm text-muted-foreground">· {v.submodel}</span>}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap mt-0.5">
                    {v.color && <span>{v.color}</span>}
                    {v.mileage && <span>{v.mileage.toLocaleString()} mi</span>}
                    {v.engineSize && <span>{v.engineSize}</span>}
                  </div>
                  {(() => {
                    const c = listingCounts[v.id];
                    if (!c || c.total === 0) return null;
                    return (
                      <button
                        type="button"
                        data-testid={`btn-vehicle-listings-${v.id}`}
                        onClick={(e) => { e.stopPropagation(); setListingsVehicle(v); }}
                        title="View this vehicle's listings"
                        className="flex items-center gap-1.5 mt-2 flex-wrap rounded-lg -ml-1 px-1 py-0.5 hover:bg-muted transition-colors cursor-pointer text-left"
                      >
                        {c.active > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                            {c.active} active
                          </span>
                        )}
                        {c.draft > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                            {c.draft} draft
                          </span>
                        )}
                        {c.pending > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                            {c.pending} pending
                          </span>
                        )}
                        {c.failed > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                            {c.failed} failed
                          </span>
                        )}
                        {c.ended > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                            {c.ended} ended
                          </span>
                        )}
                      </button>
                    );
                  })()}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${conditionColors[v.condition] ?? ""}`}>
                    {v.condition}
                  </span>
                  <div
                    className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      data-testid={`btn-edit-${v.id}`}
                      onClick={(e) => { e.stopPropagation(); openEdit(v); }}
                      className="p-2 rounded-xl hover:bg-muted transition-colors"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4 text-muted-foreground" />
                    </button>
                    <button
                      data-testid={`btn-delete-${v.id}`}
                      onClick={(e) => { e.stopPropagation(); setDeleteId(v.id); }}
                      className="p-2 rounded-xl hover:bg-destructive/10 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </button>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-muted-foreground transition-colors" />
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete vehicle?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the vehicle from your collection. This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive hover:bg-destructive/90"
              onClick={() => deleteId !== null && handleDelete(deleteId)}
            >
              {deleteVehicleMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Detail Sheet ─────────────────────────────────────────────────────── */}
      <Sheet open={!!detailVehicle} onOpenChange={(open) => { if (!open) setDetailVehicle(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg rounded-l-2xl overflow-y-auto">
          {detailVehicle && (
            <>
              <SheetHeader className="pb-3">
                {detailVehicle.stock && (
                  <p className="text-xs font-semibold text-primary uppercase tracking-widest">
                    Stock #{detailVehicle.stock}
                  </p>
                )}
                <SheetTitle className="text-2xl leading-tight">
                  {detailVehicle.year} {detailVehicle.make} {detailVehicle.model}
                  {detailVehicle.submodel && (
                    <span className="text-muted-foreground font-normal text-lg"> · {detailVehicle.submodel}</span>
                  )}
                </SheetTitle>
                <div className="flex items-center gap-2 pt-1">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${conditionColors[detailVehicle.condition] ?? ""}`}>
                    {detailVehicle.condition}
                  </span>
                </div>
              </SheetHeader>

              <div className="mt-4 space-y-5 pb-8">
                {/* Basic Info */}
                <div className="bg-card rounded-2xl border overflow-hidden">
                  <div className="px-4 py-3 border-b bg-muted/30">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Basic Info</p>
                  </div>
                  <div className="px-4 divide-y">
                    <InfoRow label="Year" value={detailVehicle.year} />
                    <InfoRow label="Make" value={detailVehicle.make} />
                    <InfoRow label="Model" value={detailVehicle.model} />
                    <InfoRow label="Submodel / Trim" value={detailVehicle.submodel} />
                    <InfoRow label="Color" value={detailVehicle.color} />
                    <InfoRow label="Mileage" value={detailVehicle.mileage ? `${detailVehicle.mileage.toLocaleString()} mi` : null} />
                    <InfoRow label="Stock #" value={detailVehicle.stock} />
                    <InfoRow label="VIN" value={detailVehicle.vin} />
                  </div>
                </div>

                {/* Engine & Drivetrain */}
                {(detailVehicle.engineSize || detailVehicle.engineType || detailVehicle.transmission || detailVehicle.driveType) && (
                  <div className="bg-card rounded-2xl border overflow-hidden">
                    <div className="px-4 py-3 border-b bg-muted/30">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Engine & Drivetrain</p>
                    </div>
                    <div className="px-4 divide-y">
                      <InfoRow label="Engine Size" value={detailVehicle.engineSize} />
                      <InfoRow label="Engine Type" value={detailVehicle.engineType} />
                      <InfoRow label="Transmission" value={detailVehicle.transmission} />
                      <InfoRow label="Drive Type" value={detailVehicle.driveType} />
                    </div>
                  </div>
                )}

                {/* Damage / Issues */}
                {detailVehicle.damageIssues && (
                  <div className="bg-card rounded-2xl border overflow-hidden">
                    <div className="px-4 py-3 border-b bg-muted/30">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Damage / Issues</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-sm leading-relaxed">{detailVehicle.damageIssues}</p>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <Button
                  variant="outline"
                  className="w-full rounded-xl gap-2 justify-start border-primary/30 text-primary hover:bg-primary/5"
                  onClick={() => { setDetailVehicle(null); setLocation(`/vehicle/${detailVehicle.id}/financials`); }}
                >
                  <DollarSign className="w-4 h-4" />
                  View Financials
                  <ChevronRight className="w-4 h-4 ml-auto" />
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    className="flex-1 rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => { setDetailVehicle(null); setDeleteId(detailVehicle.id); }}
                  >
                    <Trash2 className="w-4 h-4 mr-2" /> Delete
                  </Button>
                  <Button
                    className="flex-1 rounded-xl"
                    onClick={() => openEdit(detailVehicle)}
                  >
                    <Pencil className="w-4 h-4 mr-2" /> Edit Vehicle
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* ── Per-vehicle Listings Sheet ───────────────────────────────────────── */}
      <Sheet open={!!listingsVehicle} onOpenChange={(open) => { if (!open) setListingsVehicle(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg rounded-l-2xl overflow-y-auto">
          {listingsVehicle && (() => {
            const vehicleListings = (allListings ?? []).filter((l: any) => l.vehicleId === listingsVehicle.id);
            return (
              <>
                <SheetHeader className="pb-2">
                  <SheetTitle>Listings for this vehicle</SheetTitle>
                  <p className="text-sm text-muted-foreground">
                    {listingsVehicle.year} {listingsVehicle.make} {listingsVehicle.model}
                    {listingsVehicle.submodel && ` · ${listingsVehicle.submodel}`}
                  </p>
                </SheetHeader>

                <div className="mt-4 space-y-2 pb-8">
                  {vehicleListings.length === 0 ? (
                    <div className="bg-muted/40 rounded-2xl border p-8 text-center">
                      <Package className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-40" />
                      <p className="text-sm text-muted-foreground">No listings for this vehicle yet.</p>
                    </div>
                  ) : (
                    vehicleListings.map((l: any) => (
                      <button
                        key={l.id}
                        type="button"
                        data-testid={`vehicle-listing-${l.id}`}
                        onClick={() => { setListingsVehicle(null); setLocation(`/create-listing?listingId=${l.id}`); }}
                        className="w-full text-left bg-card rounded-2xl border px-4 py-3 flex items-center gap-3 hover:shadow-sm hover:border-primary/30 transition-all"
                      >
                        {l.primaryImageUrl ? (
                          <img src={l.primaryImageUrl} className="w-12 h-12 rounded-xl object-cover bg-muted flex-shrink-0" />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                            <Package className="w-4 h-4 text-muted-foreground" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{l.title}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {l.listingNumber && <span className="font-mono">{l.listingNumber}</span>}
                            {l.price != null && <span>${l.price.toLocaleString()}</span>}
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize flex-shrink-0">
                          {l.status}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      </button>
                    ))
                  )}

                  <Button
                    variant="outline"
                    className="w-full rounded-xl mt-2"
                    onClick={() => { setListingsVehicle(null); setLocation("/active-listings"); }}
                  >
                    View all listings
                  </Button>
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>

      {/* ── Edit Sheet ───────────────────────────────────────────────────────── */}
      <Sheet open={editVehicleId !== null} onOpenChange={(open) => { if (!open) setEditVehicleId(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg rounded-l-2xl overflow-y-auto">
          <SheetHeader className="pb-2">
            <SheetTitle>Edit Vehicle</SheetTitle>
            <p className="text-sm text-muted-foreground">{editVehicleName}</p>
          </SheetHeader>

          {editVehicleId !== null && (
            <div className="mt-4 space-y-5 pb-8">
              <ProfitabilityPanel vehicleId={editVehicleId} />

              {/* VIN Decode */}
              <div className="bg-muted/40 rounded-2xl border p-4 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Auto-fill from VIN</p>
                <div className="flex gap-2">
                  <Input
                    placeholder="1HGBH41JXMN109186"
                    className="rounded-xl font-mono uppercase flex-1"
                    value={fields.vin}
                    onChange={(e) => set("vin", e.target.value.toUpperCase())}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    className="rounded-xl px-4 gap-2 flex-shrink-0"
                    onClick={handleDecodeVin}
                    disabled={decoding}
                  >
                    {decoding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {decoding ? "Decoding..." : "Decode"}
                  </Button>
                </div>
              </div>

              {/* Basic Info */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Basic Info</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Year <span className="text-destructive">*</span></Label>
                    <Input type="number" placeholder="2005" className="rounded-xl" value={fields.year} onChange={(e) => set("year", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Make <span className="text-destructive">*</span></Label>
                    <Input placeholder="Toyota" className="rounded-xl" value={fields.make} onChange={(e) => set("make", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Model <span className="text-destructive">*</span></Label>
                    <Input placeholder="Camry" className="rounded-xl" value={fields.model} onChange={(e) => set("model", e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Submodel / Trim</Label>
                    <Input placeholder="SE" className="rounded-xl" value={fields.submodel} onChange={(e) => set("submodel", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Condition</Label>
                    <Select value={fields.condition} onValueChange={(v) => set("condition", v)}>
                      <SelectTrigger className="rounded-xl" data-testid="select-edit-condition"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Excellent">Excellent</SelectItem>
                        <SelectItem value="Good">Good</SelectItem>
                        <SelectItem value="Fair">Fair</SelectItem>
                        <SelectItem value="Poor">Poor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Engine & Drivetrain */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Engine & Drivetrain</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Engine Size</Label>
                    <Input placeholder="3.5L V6" className="rounded-xl" value={fields.engineSize} onChange={(e) => set("engineSize", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Engine Type</Label>
                    <Input placeholder="Gasoline" className="rounded-xl" value={fields.engineType} onChange={(e) => set("engineType", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Transmission</Label>
                    <Input placeholder="Automatic" className="rounded-xl" value={fields.transmission} onChange={(e) => set("transmission", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Drive Type</Label>
                    <Input placeholder="FWD" className="rounded-xl" value={fields.driveType} onChange={(e) => set("driveType", e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Details</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Mileage</Label>
                    <Input type="number" placeholder="85000" className="rounded-xl" value={fields.mileage} onChange={(e) => set("mileage", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Color</Label>
                    <Input placeholder="Silver" className="rounded-xl" value={fields.color} onChange={(e) => set("color", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Stock #</Label>
                    <Input placeholder="A1234" className="rounded-xl" value={fields.stock} onChange={(e) => set("stock", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Purchase Cost</Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                      <Input
                        data-testid="input-edit-purchase-cost"
                        type="number" step="0.01" placeholder="2500.00"
                        className="rounded-xl pl-7" value={fields.purchaseCost}
                        onChange={(e) => set("purchaseCost", e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Damage / Notes */}
              <div className="space-y-1.5">
                <Label>Damage / Issues</Label>
                <Textarea
                  placeholder="Minor scratches on driver door, small dent on rear bumper..."
                  className="rounded-xl resize-none" rows={3}
                  value={fields.damageIssues}
                  onChange={(e) => set("damageIssues", e.target.value)}
                />
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setEditVehicleId(null)}>
                  Cancel
                </Button>
                <Button className="flex-1 rounded-xl" onClick={handleSaveEdit} disabled={updateVehicleMutation.isPending}>
                  {updateVehicleMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ProfitabilityPanel({ vehicleId }: { vehicleId: number }) {
  const { data, isLoading } = useGetVehicleProfitability(vehicleId);
  if (isLoading) return <Skeleton className="h-20 rounded-2xl" />;
  if (!data) return null;
  const profit = data.netProfit;
  const profitColor =
    profit == null ? "text-muted-foreground"
    : profit > 0 ? "text-green-600 dark:text-green-400"
    : profit < 0 ? "text-red-600 dark:text-red-400"
    : "text-foreground";
  return (
    <div className="rounded-2xl border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Profitability</p>
        <span className="text-xs text-muted-foreground">{data.soldCount} of {data.listedCount} sold</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Cost</p>
          <p className="text-lg font-semibold">{data.purchaseCost != null ? `$${data.purchaseCost.toLocaleString()}` : "—"}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Revenue</p>
          <p className="text-lg font-semibold">${data.partsRevenue.toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Profit</p>
          <p className={`text-lg font-semibold ${profitColor}`}>
            {profit != null ? `${profit >= 0 ? "+" : ""}$${profit.toLocaleString()}` : "—"}
          </p>
        </div>
      </div>
      {data.purchaseCost == null && (
        <p className="text-[11px] text-muted-foreground">Set a purchase cost to see net profit.</p>
      )}
    </div>
  );
}
