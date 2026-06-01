import { useEffect, useRef } from "react";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Car,
  ScanLine,
  TrendingUp,
  Camera,
  Rocket,
  BarChart3,
  Smartphone,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";

import Dashboard from "@/pages/dashboard";
import MyAccount from "@/pages/my-account";
import Collection from "@/pages/collection";
import AddVehicle from "@/pages/add-vehicle";
import BeginListing from "@/pages/begin-listing";
import CreateListing from "@/pages/create-listing";
import ListingSuccess from "@/pages/listing-success";
import ActiveListings from "@/pages/active-listings";
import Reports from "@/pages/reports";
import VehicleFinancials from "@/pages/vehicle-financials";
import BottomNav from "@/components/bottom-nav";
import { useAppTheme } from "@/hooks/use-app-theme";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

const clerkPubKey = publishableKeyFromHost(window.location.hostname, import.meta.env.VITE_CLERK_PUBLISHABLE_KEY);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.png`,
  },
  variables: {
    colorPrimary: "hsl(211 100% 50%)",
    colorForeground: "hsl(240 10% 3.9%)",
    colorMutedForeground: "hsl(240 3.8% 46.1%)",
    colorDanger: "hsl(0 84.2% 60.2%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(240 10% 3.9%)",
    colorNeutral: "hsl(240 5.9% 90%)",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    borderRadius: "16px",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl bg-white dark:bg-black border border-gray-200 dark:border-gray-800",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-2xl font-semibold tracking-tight text-gray-900 dark:text-white",
    headerSubtitle: "text-sm text-gray-500 dark:text-gray-400",
    socialButtonsBlockButtonText: "text-sm font-medium text-gray-700 dark:text-gray-200",
    formFieldLabel: "text-sm font-medium text-gray-700 dark:text-gray-200",
    footerActionLink: "text-sm font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400",
    footerActionText: "text-sm text-gray-500 dark:text-gray-400",
    dividerText: "text-xs text-gray-500 dark:text-gray-400",
    identityPreviewEditButton: "text-blue-600 hover:text-blue-500",
    formFieldSuccessText: "text-sm text-green-600",
    alertText: "text-sm text-red-600",
    logoBox: "flex justify-center mb-6",
    logoImage: "h-12 w-auto",
    socialButtonsBlockButton: "border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-900",
    formButtonPrimary: "bg-blue-600 hover:bg-blue-700 text-white",
    formFieldInput: "border-2 border-gray-300 dark:border-gray-700 rounded-lg !outline-none focus:!border-blue-600 focus:!ring-4 focus:!ring-blue-500/30 dark:focus:!border-blue-400 dark:focus:!ring-blue-400/30 transition-shadow",
    footerAction: "flex justify-center gap-2",
    dividerLine: "bg-gray-200 dark:bg-gray-700",
    alert: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/50",
    otpCodeFieldInput: "border-2 border-gray-300 dark:border-gray-700 !text-gray-900 dark:!text-white !text-2xl font-bold !outline-none focus:!border-blue-600 focus:!ring-4 focus:!ring-blue-500/30 dark:focus:!border-blue-400 dark:focus:!ring-blue-400/30 transition-shadow",
    formFieldInputShowPasswordButton: "text-gray-500 hover:text-gray-900 dark:hover:text-white",
    formFieldRow: "space-y-4",
    main: "px-8 py-10",
  },
};

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);
  return null;
}

const FEATURES = [
  {
    icon: ScanLine,
    title: "VIN-powered inventory",
    body: "Scan a VIN and watch year, make, model, engine, transmission, and drivetrain auto-fill from the official NHTSA database. No more typing.",
  },
  {
    icon: TrendingUp,
    title: "Per-vehicle profit tracking",
    body: "Log what you paid. Every sale flows into a P&L panel showing cost, parts revenue, and net profit per car — so you know which buys actually paid off.",
  },
  {
    icon: Camera,
    title: "Built-in photo studio",
    body: "Shoot from your phone, upload from disk, or auto-import as you snap. Crop, rotate, brighten, reorder, and pick a hero shot — all in one editor.",
  },
  {
    icon: Rocket,
    title: "Direct eBay publishing",
    body: "Link eBay once and publish straight to Motors. Failed listings show the exact rejection reason with a one-tap retry. End listings on eBay from anywhere.",
  },
  {
    icon: BarChart3,
    title: "Reports from real eBay data",
    body: "10 KPI cards and 4 interactive charts pulled live from the eBay Orders and Finances APIs. Revenue, fees, sell-through, label costs — all in one view.",
  },
  {
    icon: Smartphone,
    title: "Mobile-first, install-anywhere",
    body: "Polished iOS-26 design language, eight built-in themes including dark mode, and full PWA support so it lives on your home screen like a native app.",
  },
];

const STATS = [
  { value: "< 5 min", label: "First listing live" },
  { value: "8", label: "Built-in themes" },
  { value: "1-tap", label: "Retry failed listings" },
  { value: "100%", label: "Your data, always" },
];

function WelcomePortal() {
  return (
    <div className="min-h-screen bg-linear-to-b from-black via-zinc-950 to-black text-white relative overflow-hidden dark">
      {/* Decorative ambient glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-48 -right-48 w-[40rem] h-[40rem] bg-blue-500/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -left-48 w-[40rem] h-[40rem] bg-purple-500/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-48 right-1/4 w-[40rem] h-[40rem] bg-cyan-400/10 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-8 lg:py-14">
        {/* Top bar */}
        <header className="flex items-center justify-between mb-10 lg:mb-16 fade-in">
          <div className="flex items-center gap-3">
            <img src={`${basePath}/logo.png`} alt="Auto Listing Pro" className="h-10 w-10 rounded-xl shadow-sm" />
            <span className="font-semibold tracking-tight text-gray-900 dark:text-white">Auto Listing Pro</span>
          </div>
          <a
            href="#sign-in"
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:text-blue-600 dark:hover:text-blue-400 transition"
          >
            Sign in <ArrowRight className="w-4 h-4" />
          </a>
        </header>

        {/* Hero + Sign-in */}
        <section className="grid lg:grid-cols-[1.15fr_1fr] gap-10 lg:gap-16 items-center mb-20 lg:mb-28">
          <div className="fade-in">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-xs font-medium text-blue-700 dark:text-blue-300 mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              Purpose-built for eBay Motors
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight text-gray-900 dark:text-white leading-[1.05]">
              Turn parted-out cars into{" "}
              <span
                style={{
                  backgroundImage: "linear-gradient(90deg, #2563eb 0%, #06b6d4 50%, #10b981 100%)",
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  color: "transparent",
                }}
              >
                pure profit.
              </span>
            </h1>
            <p className="mt-6 text-lg sm:text-xl text-gray-600 dark:text-gray-300 leading-relaxed max-w-xl">
              The fastest way to inventory vehicles, build listings, publish to eBay Motors,
              and track every dollar of profit — all from one polished, dealership-grade workspace.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#sign-in"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-semibold shadow-lg shadow-gray-900/10 hover:shadow-xl hover:shadow-gray-900/20 transition-all hover:-translate-y-0.5"
              >
                Get started free <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#features"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white dark:bg-zinc-900 text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-zinc-800 hover:bg-gray-50 dark:hover:bg-zinc-800 transition"
              >
                See how it works
              </a>
            </div>

            <div className="mt-10 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-xl">
              {STATS.map((s) => (
                <div key={s.label}>
                  <div className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-white">{s.value}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Sign-in card */}
          <div id="sign-in" className="fade-in scroll-mt-8">
            <div className="relative">
              <div className="absolute -inset-4 bg-linear-to-br from-blue-500/20 via-cyan-400/10 to-purple-500/20 rounded-[2rem] blur-2xl" />
              <div className="relative">
                <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
              </div>
            </div>
            <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-4 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Secured by Clerk · Your data is yours from day one
            </p>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mb-20 lg:mb-28 scroll-mt-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">
              Everything you need to sell faster.
            </h2>
            <p className="mt-4 text-lg text-gray-600 dark:text-gray-300">
              Stop juggling spreadsheets, eBay's seller hub, and a camera roll. Auto Listing Pro brings
              your entire workflow into one place — from the moment a vehicle enters inventory to the
              day the last part sells.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="group bg-white/70 dark:bg-zinc-900/60 backdrop-blur border border-gray-200/60 dark:border-zinc-800/60 rounded-2xl p-6 hover:shadow-xl hover:shadow-gray-900/5 hover:-translate-y-1 transition-all duration-300"
              >
                <div className="w-11 h-11 rounded-xl bg-linear-to-br from-blue-500 to-cyan-500 text-white flex items-center justify-center mb-4 shadow-lg shadow-blue-500/20 group-hover:scale-110 transition-transform">
                  <f.icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-gray-900 dark:text-white tracking-tight">{f.title}</h3>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Who it's for */}
        <section className="mb-20 lg:mb-28">
          <div className="bg-linear-to-br from-gray-900 to-zinc-800 dark:from-zinc-900 dark:to-black rounded-3xl p-8 sm:p-12 lg:p-14 text-white shadow-2xl">
            <div className="grid lg:grid-cols-[1fr_1.2fr] gap-10 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-medium mb-5">
                  <Car className="w-3.5 h-3.5" />
                  Built for the trade
                </div>
                <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
                  If you turn cars into cash, this is your software.
                </h2>
                <p className="mt-4 text-gray-300 leading-relaxed">
                  Most listing tools are generic — built for clothes, electronics, or collectibles, then
                  bolted onto eBay Motors as an afterthought. Auto Listing Pro knows the difference
                  between a transmission and a tail light.
                </p>
              </div>
              <ul className="space-y-3.5">
                {[
                  "Independent dismantlers turning whole vehicles into hundreds of listings",
                  "Used car dealers supplementing their lot with parts revenue",
                  "Power resellers who've outgrown the eBay seller hub",
                  "Shops and small teams that need a tool a tech can use on a phone — no training",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3 text-gray-200">
                    <CheckCircle2 className="w-5 h-5 mt-0.5 text-cyan-400 flex-shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">
            Your first listing live in under 5 minutes.
          </h2>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-300">
            Nothing to install. Nothing to configure. Just sign in, add a vehicle, and start selling.
          </p>
          <a
            href="#sign-in"
            className="mt-8 inline-flex items-center gap-2 px-7 py-4 rounded-2xl bg-linear-to-r from-blue-600 to-cyan-500 text-white font-semibold shadow-xl shadow-blue-500/30 hover:shadow-2xl hover:shadow-blue-500/40 hover:-translate-y-0.5 transition-all"
          >
            Create your account <ArrowRight className="w-4 h-4" />
          </a>
        </section>

        <footer className="text-center text-xs text-gray-500 dark:text-gray-400 pt-8 border-t border-gray-200/60 dark:border-zinc-800/60">
          © {new Date().getFullYear()} Auto Listing Pro · Dealership-grade automotive listing tool
        </footer>
      </div>
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <Redirect to="/sign-in" />
      </Show>
    </>
  );
}

function SignInPage() {
  return <WelcomePortal />;
}

function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
    </div>
  );
}

function ProtectedRoute({ component: Component, ...rest }: { component: React.ComponentType, path: string }) {
  return (
    <Route {...rest}>
      <Show when="signed-in">
        <Component />
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </Route>
  );
}

const NAV_ROUTES = ["/dashboard", "/collection", "/active-listings", "/my-account"];

function NavLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <BottomNav />
    </>
  );
}

function Router() {
  const [location] = useLocation();
  const showNav = NAV_ROUTES.some((r) => location === r || location.startsWith(r + "/"));
  useAppTheme();

  return (
    <>
      <Switch>
        <Route path="/" component={HomeRedirect} />
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <ProtectedRoute path="/dashboard" component={Dashboard} />
        <ProtectedRoute path="/my-account" component={MyAccount} />
        <ProtectedRoute path="/collection" component={Collection} />
        <ProtectedRoute path="/add-vehicle" component={AddVehicle} />
        <ProtectedRoute path="/begin-listing" component={BeginListing} />
        <ProtectedRoute path="/create-listing" component={CreateListing} />
        <ProtectedRoute path="/listing-success" component={ListingSuccess} />
        <ProtectedRoute path="/active-listings" component={ActiveListings} />
        <ProtectedRoute path="/reports" component={Reports} />
        <ProtectedRoute path="/vehicle/:id/financials" component={VehicleFinancials} />
        <Route>
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-4xl font-bold text-gray-900 mb-4">404</h1>
              <p className="text-gray-500 mb-8">Page not found</p>
              <a href={`${basePath}/`} className="text-blue-600 hover:underline">Return home</a>
            </div>
          </div>
        </Route>
      </Switch>
      {showNav && <BottomNav />}
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey!}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Welcome back", subtitle: "Sign in to Auto Listing Pro" } },
        signUp: { start: { title: "Create your account", subtitle: "Start listing vehicles professionally" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Router />
        <Toaster />
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function App() {
  return (
    <TooltipProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
    </TooltipProvider>
  );
}