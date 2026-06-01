import { useLocation } from "wouter";
import { CheckCircle, Home, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ListingSuccess() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-background fade-in flex items-center justify-center p-6">
      <div className="max-w-sm w-full text-center space-y-8">
        <div className="space-y-4">
          <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle className="w-10 h-10 text-green-600" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Listing Submitted</h1>
            <p className="text-muted-foreground mt-2 text-sm">
              Your listing has been submitted to eBay successfully.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <Button
            data-testid="btn-continue-listing"
            onClick={() => setLocation("/create-listing")}
            className="w-full rounded-xl"
          >
            <Plus className="w-4 h-4 mr-2" />
            Continue Listing
          </Button>
          <Button
            data-testid="btn-return-home"
            variant="outline"
            onClick={() => setLocation("/dashboard")}
            className="w-full rounded-xl"
          >
            <Home className="w-4 h-4 mr-2" />
            Return to Homepage
          </Button>
        </div>
      </div>
    </div>
  );
}
