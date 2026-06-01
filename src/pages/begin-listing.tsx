import { useState } from "react";
import { useLocation, useSearch } from "wouter";
import {
  useListVehicleMakes, useListVehicleModelsByMake, useListVehicleYearsByMakeModel,
  useListVehicles,
} from "@workspace/api-client-react";
import { ArrowLeft, House, ChevronRight, Car } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type Step = "make" | "model" | "year";

export default function BeginListing() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);

  const initialStep = (params.get("step") as Step) || "make";
  const initialMake = params.get("make") || "";
  const initialModel = params.get("model") || "";

  const [step, setStep] = useState<Step>(initialStep);
  const [selectedMake, setSelectedMake] = useState(initialMake);
  const [selectedModel, setSelectedModel] = useState(initialModel);

  const { data: makes, isLoading: makesLoading } = useListVehicleMakes();
  const { data: models, isLoading: modelsLoading } = useListVehicleModelsByMake(selectedMake, {
    query: { enabled: !!selectedMake } as any,
  });
  const { data: years, isLoading: yearsLoading } = useListVehicleYearsByMakeModel(selectedMake, selectedModel, {
    query: { enabled: !!selectedMake && !!selectedModel } as any,
  });
  const { data: vehicles } = useListVehicles();

  function handleSelectMake(make: string) {
    setSelectedMake(make);
    setStep("model");
  }

  function handleSelectModel(model: string) {
    setSelectedModel(model);
    setStep("year");
  }

  function handleSelectYear(year: number) {
    // Find the matching vehicle
    const vehicle = vehicles?.find(
      (v) => v.make === selectedMake && v.model === selectedModel && v.year === year
    );
    if (vehicle) {
      setLocation(`/create-listing?vehicleId=${vehicle.id}`);
    } else {
      setLocation("/create-listing");
    }
  }

  const steps: Step[] = ["make", "model", "year"];
  const stepLabels: Record<Step, string> = { make: "Make", model: "Model", year: "Year" };

  return (
    <div className="min-h-screen bg-background fade-in">
      <header className="glass-panel sticky top-0 z-50 px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors" title="Home">
            <House className="w-5 h-5" />
          </button>
          <button
            data-testid="btn-back"
            onClick={() => {
              if (step === "make") setLocation("/dashboard");
              else if (step === "model") setStep("make");
              else setStep("model");
            }}
            className="p-2 rounded-xl hover:bg-muted transition-colors ml-3"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">New Listing</p>
            <h1 className="text-xl font-semibold">Select Vehicle</h1>
          </div>
        </div>
        {/* Breadcrumbs */}
        <div className="mt-3 flex items-center gap-2 text-sm">
          {steps.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <span className={`font-medium ${step === s ? "text-primary" : i < steps.indexOf(step) ? "text-foreground" : "text-muted-foreground"}`}>
                {s === "make" ? selectedMake || stepLabels[s] : s === "model" ? selectedModel || stepLabels[s] : stepLabels[s]}
              </span>
              {i < steps.length - 1 && <ChevronRight className="w-3 h-3 text-muted-foreground" />}
            </div>
          ))}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        {step === "make" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground mb-4">Select the make of the vehicle you want to list.</p>
            {makesLoading ? (
              Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)
            ) : !makes?.length ? (
              <div className="bg-card rounded-2xl border p-12 text-center">
                <Car className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="font-semibold mb-1">No vehicles in collection</h3>
                <p className="text-sm text-muted-foreground">Add vehicles to your collection first.</p>
              </div>
            ) : makes?.map((make) => (
              <button
                key={make}
                data-testid={`btn-make-${make}`}
                onClick={() => handleSelectMake(make)}
                className="w-full text-left bg-card rounded-xl border px-5 py-4 flex items-center justify-between hover:bg-muted/30 transition-colors"
              >
                <span className="font-medium">{make}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}

        {step === "model" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground mb-4">Select the model of your {selectedMake}.</p>
            {modelsLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)
            ) : models?.map((model) => (
              <button
                key={model}
                data-testid={`btn-model-${model}`}
                onClick={() => handleSelectModel(model)}
                className="w-full text-left bg-card rounded-xl border px-5 py-4 flex items-center justify-between hover:bg-muted/30 transition-colors"
              >
                <span className="font-medium">{model}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}

        {step === "year" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground mb-4">Select the year of your {selectedMake} {selectedModel}.</p>
            {yearsLoading ? (
              Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)
            ) : years?.map((year) => (
              <button
                key={year}
                data-testid={`btn-year-${year}`}
                onClick={() => handleSelectYear(year)}
                className="w-full text-left bg-card rounded-xl border px-5 py-4 flex items-center justify-between hover:bg-muted/30 transition-colors"
              >
                <span className="font-medium">{year}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
