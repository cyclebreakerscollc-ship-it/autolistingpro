import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import {
  useCreateVehicle,
  getListVehiclesQueryKey, getListVehicleMakesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, House, Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const schema = z.object({
  year: z.coerce.number().int().min(1900).max(new Date().getFullYear() + 1),
  make: z.string().min(1, "Required"),
  model: z.string().min(1, "Required"),
  submodel: z.string().optional(),
  engineSize: z.string().optional(),
  engineType: z.string().optional(),
  transmission: z.string().optional(),
  driveType: z.string().optional(),
  vin: z.string().optional(),
  mileage: z.coerce.number().int().min(0).optional().or(z.literal("")),
  color: z.string().optional(),
  condition: z.enum(["Excellent", "Good", "Fair", "Poor"]),
  damageIssues: z.string().optional(),
  stock: z.string().optional(),
  purchaseCost: z.coerce.number().min(0).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

function RequiredMark() {
  return <span className="text-destructive ml-0.5">*</span>;
}

export default function AddVehicle() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createVehicle = useCreateVehicle();
  const [decoding, setDecoding] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      year: new Date().getFullYear(),
      make: "",
      model: "",
      submodel: "",
      engineSize: "",
      engineType: "",
      transmission: "",
      driveType: "",
      vin: "",
      mileage: "" as any,
      color: "",
      condition: "Good",
      damageIssues: "",
      stock: "",
      purchaseCost: "" as any,
    },
  });

  async function handleDecodeVin() {
    const vin = (form.getValues("vin") ?? "").trim();
    if (!vin) {
      toast({ title: "Enter a VIN first", description: "Type or paste a VIN, then tap Decode.", variant: "destructive" });
      return;
    }
    if (vin.length < 11) {
      toast({ title: "VIN too short", description: "VIN must be at least 11 characters.", variant: "destructive" });
      return;
    }
    setDecoding(true);
    try {
      const resp = await fetch(`/api/vehicles/decode-vin/${encodeURIComponent(vin)}`, {
        credentials: "include",
      });
      if (!resp.ok) throw new Error("decode failed");
      const result = await resp.json();
      const filled: string[] = [];
      const setIf = (k: keyof FormValues, v: any) => {
        if (v !== null && v !== undefined && v !== "") {
          form.setValue(k, v as any, { shouldValidate: true, shouldDirty: true });
          filled.push(String(k));
        }
      };
      setIf("year", result.year);
      setIf("make", result.make);
      setIf("model", result.model);
      setIf("submodel", result.submodel);
      setIf("engineSize", result.engineSize);
      setIf("engineType", result.engineType);
      setIf("transmission", result.transmission);
      setIf("driveType", result.driveType);
      if (filled.length === 0) {
        toast({ title: "No data found", description: "We couldn't decode this VIN.", variant: "destructive" });
      } else {
        toast({ title: "VIN decoded", description: `Auto-filled ${filled.length} field${filled.length === 1 ? "" : "s"}.` });
      }
    } catch {
      toast({ title: "Decode failed", description: "Couldn't reach the VIN service.", variant: "destructive" });
    } finally {
      setDecoding(false);
    }
  }

  function onSubmit(values: FormValues) {
    createVehicle.mutate(
      {
        data: {
          ...values,
          mileage: values.mileage !== "" && values.mileage != null ? Number(values.mileage) : undefined,
          purchaseCost: values.purchaseCost !== "" && values.purchaseCost != null ? Number(values.purchaseCost) : undefined,
        } as any,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListVehicleMakesQueryKey() });
          toast({ title: "Vehicle added", description: "Saved to your collection." });
          setLocation("/dashboard");
        },
        onError: () => toast({ title: "Error", description: "Failed to add vehicle.", variant: "destructive" }),
      }
    );
  }

  return (
    <div className="min-h-screen bg-background fade-in">
      <header className="glass-panel sticky top-0 z-50 px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLocation("/dashboard")}
            className="p-2 rounded-xl hover:bg-muted transition-colors"
            title="Home"
          >
            <House className="w-5 h-5" />
          </button>
          <button
            data-testid="btn-back"
            onClick={() => setLocation("/dashboard")}
            className="p-2 rounded-xl hover:bg-muted transition-colors ml-3"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Collection</p>
            <h1 className="text-xl font-semibold">Add Vehicle</h1>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* VIN Decoder — top of form for fast entry */}
            <div className="bg-card rounded-2xl border p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Quick Start</h2>
                <span className="text-[10px] text-muted-foreground">Powered by NHTSA</span>
              </div>
              <p className="text-xs text-muted-foreground">Paste a VIN to auto-fill year, make, model, engine, and transmission.</p>
              {decoding && (
                <div className="flex items-center gap-2 text-xs text-primary bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Looking up VIN with NHTSA database…
                </div>
              )}
              <div className="flex gap-2">
                <FormField control={form.control} name="vin" render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input
                        data-testid="input-vin"
                        placeholder="1HGBH41JXMN109186"
                        className="rounded-xl font-mono uppercase"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <Button
                  type="button"
                  data-testid="btn-decode-vin"
                  onClick={handleDecodeVin}
                  disabled={decoding}
                  className="rounded-xl px-4 gap-2"
                  variant="secondary"
                >
                  {decoding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {decoding ? "Decoding..." : "Decode"}
                </Button>
              </div>
            </div>

            {/* Required basic info */}
            <div className="bg-card rounded-2xl border p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Basic Info</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <FormField control={form.control} name="year" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year<RequiredMark /></FormLabel>
                    <FormControl><Input data-testid="input-year" type="number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="make" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Make<RequiredMark /></FormLabel>
                    <FormControl><Input data-testid="input-make" placeholder="Toyota" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="model" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Model<RequiredMark /></FormLabel>
                    <FormControl><Input data-testid="input-model" placeholder="Camry" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="submodel" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Submodel / Trim</FormLabel>
                    <FormControl><Input data-testid="input-submodel" placeholder="SE" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="condition" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Condition<RequiredMark /></FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-condition">
                          <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Excellent">Excellent</SelectItem>
                        <SelectItem value="Good">Good</SelectItem>
                        <SelectItem value="Fair">Fair</SelectItem>
                        <SelectItem value="Poor">Poor</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>

            {/* Engine & Drivetrain */}
            <div className="bg-card rounded-2xl border p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Engine & Drivetrain</h2>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="engineSize" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Size</FormLabel>
                    <FormControl><Input data-testid="input-engineSize" placeholder="2.5L" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="engineType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine Type</FormLabel>
                    <FormControl><Input data-testid="input-engineType" placeholder="V6 DOHC" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="transmission" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Transmission</FormLabel>
                    <FormControl><Input data-testid="input-transmission" placeholder="Automatic" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="driveType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Drive Type</FormLabel>
                    <FormControl><Input data-testid="input-driveType" placeholder="AWD" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
            </div>

            {/* Details */}
            <div className="bg-card rounded-2xl border p-6 space-y-4">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Details</h2>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="mileage" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mileage</FormLabel>
                    <FormControl><Input data-testid="input-mileage" type="number" placeholder="45000" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="color" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Color</FormLabel>
                    <FormControl><Input data-testid="input-color" placeholder="Pearl White" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="stock" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stock #</FormLabel>
                    <FormControl><Input data-testid="input-stock" placeholder="STK-001" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="purchaseCost" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Cost</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                        <Input data-testid="input-purchase-cost" type="number" step="0.01" placeholder="2500.00" className="pl-7" {...field} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="damageIssues" render={({ field }) => (
                <FormItem>
                  <FormLabel>Damage / Issues</FormLabel>
                  <FormControl>
                    <Textarea data-testid="textarea-damage" placeholder="Describe any damage or issues..." className="resize-none" rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                data-testid="btn-cancel"
                className="flex-1 rounded-xl"
                onClick={() => setLocation("/dashboard")}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                data-testid="btn-add-vehicle"
                className="flex-1 rounded-xl"
                disabled={createVehicle.isPending}
              >
                {createVehicle.isPending ? "Adding..." : "Add Vehicle"}
              </Button>
            </div>
          </form>
        </Form>
      </main>
    </div>
  );
}
