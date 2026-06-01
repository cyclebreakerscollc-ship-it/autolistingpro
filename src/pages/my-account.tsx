import { useState, useEffect } from "react";
import { useClerk, useUser, useReverification } from "@clerk/react";
import { useLocation, useSearch } from "wouter";
import {
  useGetMyProfile, useUpdateMyProfile, useUpdateUserTheme,
  useGetEbayAccount, useUnlinkEbayAccount, useListShippingPolicies,
  useSyncShippingPolicies, useListReturnPolicies, useSyncReturnPolicies,
  useListPaymentPolicies, useSyncPaymentPolicies,
  getGetMyProfileQueryKey, getListShippingPoliciesQueryKey,
  getListReturnPoliciesQueryKey, getListPaymentPoliciesQueryKey,
  getGetEbayAccountQueryKey, getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, House, LogOut, Unlink, RefreshCw, Moon, Sun, CheckCircle,
  ExternalLink, Copy, ChevronDown, ChevronUp, AlertCircle, Mail,
  Lock, Loader2, ShieldCheck, Eye, EyeOff, FolderOpen, X,
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getDefaultWatchFolder,
  saveDefaultWatchFolder,
  clearDefaultWatchFolder,
} from "@/lib/watch-folder-store";
import { applyTheme } from "@/lib/theme";

const THEMES = [
  { id: "ios-blue", label: "iOS Blue", color: "#007AFF" },
  { id: "graphite-gray", label: "Graphite Gray", color: "#4A4A4A" },
  { id: "midnight-black", label: "Midnight Black", color: "#1C1C1E" },
  { id: "silver-white", label: "Silver White", color: "#C8C8C8" },
  { id: "emerald-green", label: "Emerald Green", color: "#34C759" },
  { id: "crimson-red", label: "Crimson Red", color: "#FF3B30" },
  { id: "titanium", label: "Titanium", color: "#C5A028" },
  { id: "ocean-blue", label: "Ocean Blue", color: "#32ADE6" },
  { id: "royal-purple", label: "Royal Purple", color: "#8B5CF6" },
];

function SetupGuide() {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const callbackUrl = `${window.location.origin}/api/ebay/callback`;

  function copy(text: string, label: string) {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied` });
  }

  return (
    <div className="border border-amber-200 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-800/40 rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 text-left"
      >
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">eBay Developer Setup Required</p>
            <p className="text-xs text-amber-700 dark:text-amber-400">Follow these steps to get your credentials</p>
          </div>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-amber-600" /> : <ChevronDown className="w-4 h-4 text-amber-600" />}
      </button>

      {open && (
        <div className="px-5 pb-5 space-y-4 border-t border-amber-200 dark:border-amber-800/40 pt-4">
          <ol className="space-y-4 text-sm">
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center font-bold">1</span>
              <div>
                <p className="font-medium text-amber-900 dark:text-amber-200">Create a free eBay developer account</p>
                <a
                  href="https://developer.ebay.com/my/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 hover:underline mt-1"
                >
                  developer.ebay.com/my/keys <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center font-bold">2</span>
              <div>
                <p className="font-medium text-amber-900 dark:text-amber-200">Create a Production application and copy your <strong>App ID</strong> and <strong>Cert ID</strong></p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">Set these as secrets: <code className="bg-amber-100 dark:bg-amber-900/30 px-1 rounded">EBAY_CLIENT_ID</code> (App ID) and <code className="bg-amber-100 dark:bg-amber-900/30 px-1 rounded">EBAY_CLIENT_SECRET</code> (Cert ID)</p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center font-bold">3</span>
              <div>
                <p className="font-medium text-amber-900 dark:text-amber-200">Register your Redirect URI (RuName)</p>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 mb-2">In your eBay app settings, go to <strong>User Tokens → Get a Token from eBay via Your Application</strong> and add this exact callback URL:</p>
                <div className="flex items-center gap-2 bg-white dark:bg-black/30 border border-amber-200 dark:border-amber-800/40 rounded-xl px-3 py-2">
                  <code className="text-xs flex-1 break-all">{callbackUrl}</code>
                  <button onClick={() => copy(callbackUrl, "Callback URL")} className="flex-shrink-0">
                    <Copy className="w-3.5 h-3.5 text-amber-600" />
                  </button>
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">Copy the generated <strong>RuName</strong> and set it as secret: <code className="bg-amber-100 dark:bg-amber-900/30 px-1 rounded">EBAY_RUNAME</code></p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-amber-600 text-white text-xs flex items-center justify-center font-bold">4</span>
              <div>
                <p className="font-medium text-amber-900 dark:text-amber-200">Add the 3 secrets in the Replit Secrets tab</p>
                <div className="mt-2 space-y-1.5">
                  {["EBAY_CLIENT_ID", "EBAY_CLIENT_SECRET", "EBAY_RUNAME"].map((k) => (
                    <div key={k} className="flex items-center gap-2 bg-white dark:bg-black/30 border border-amber-200 dark:border-amber-800/40 rounded-xl px-3 py-1.5">
                      <code className="text-xs flex-1">{k}</code>
                      <button onClick={() => copy(k, k)}>
                        <Copy className="w-3 h-3 text-amber-600" />
                      </button>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-400 mt-2">After adding secrets, restart the API Server workflow, then come back and click Link eBay Account.</p>
              </div>
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}

export default function MyAccount() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const { signOut } = useClerk();
  const { user } = useUser();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: profile, isLoading: profileLoading } = useGetMyProfile();
  const { data: ebayAccount, refetch: refetchEbay } = useGetEbayAccount();
  const { data: shippingPolicies } = useListShippingPolicies();
  const { data: returnPolicies } = useListReturnPolicies();
  const { data: paymentPolicies } = useListPaymentPolicies();
  const updateProfile = useUpdateMyProfile();
  const updateTheme = useUpdateUserTheme();
  const unlinkEbay = useUnlinkEbayAccount();
  const syncPolicies = useSyncShippingPolicies();
  const syncReturnPolicies = useSyncReturnPolicies();
  const syncPaymentPolicies = useSyncPaymentPolicies();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateOrProvince, setStateOrProvince] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("US");
  const [defaultDescription, setDefaultDescription] = useState("");
  const [defaultShippingPolicyId, setDefaultShippingPolicyId] = useState<string>("");
  const [defaultReturnPolicyId, setDefaultReturnPolicyId] = useState<string>("");
  const [defaultPaymentPolicyId, setDefaultPaymentPolicyId] = useState<string>("");
  const [minPhotosRequired, setMinPhotosRequired] = useState(1);
  const [allowBestOffer, setAllowBestOffer] = useState(true);
  const [defaultWatchFolderName, setDefaultWatchFolderName] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState("ios-blue");
  const [darkMode, setDarkMode] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [pendingNav, setPendingNav] = useState<string | null>(null);
  const [credentialsConfigured, setCredentialsConfigured] = useState<boolean | null>(null);
  const [ebayAuthUrl, setEbayAuthUrl] = useState<string | null>(null);

  // ── Email verification ──────────────────────────────────────────────────
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyDest, setVerifyDest] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const primaryEmail = user?.primaryEmailAddress;
  const emailVerified = primaryEmail?.verification?.status === "verified";

  async function startEmailVerify() {
    if (!primaryEmail) return;
    setVerifyBusy(true);
    setVerifyError(null);
    try {
      await primaryEmail.prepareVerification({ strategy: "email_code" });
      setVerifyDest(primaryEmail.emailAddress);
      setVerifyCode("");
      setVerifyOpen(true);
    } catch (e: any) {
      toast({ title: "Couldn't send code", description: e?.errors?.[0]?.message ?? "Try again.", variant: "destructive" });
    } finally {
      setVerifyBusy(false);
    }
  }

  async function submitVerifyCode() {
    if (!user || !primaryEmail) return;
    setVerifyBusy(true);
    setVerifyError(null);
    try {
      await primaryEmail.attemptVerification({ code: verifyCode.trim() });
      await user.reload();
      toast({ title: "Email verified" });
      setVerifyOpen(false);
      setVerifyCode("");
    } catch (e: any) {
      setVerifyError(e?.errors?.[0]?.message ?? "Invalid code. Try again.");
    } finally {
      setVerifyBusy(false);
    }
  }

  // ── Change password ─────────────────────────────────────────────────────
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwBusy, setPwBusy] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const passwordEnabled = !!user?.passwordEnabled;

  const updatePasswordReverified = useReverification(
    (args: Parameters<NonNullable<typeof user>["updatePassword"]>[0]) => {
      if (!user) throw new Error("Not signed in");
      return user.updatePassword(args);
    },
  );

  async function handleChangePassword() {
    if (!user) return;
    if (newPassword.length < 8) {
      toast({ title: "Password too short", description: "Use at least 8 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setPwBusy(true);
    try {
      await updatePasswordReverified(
        passwordEnabled
          ? { currentPassword, newPassword, signOutOfOtherSessions: true }
          : { newPassword, signOutOfOtherSessions: true }
      );
      toast({ title: passwordEnabled ? "Password updated" : "Password set" });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (e: any) {
      const code = e?.errors?.[0]?.code;
      if (code === "session_reverification_cancelled") {
        toast({ title: "Verification cancelled", description: "Password was not changed.", variant: "destructive" });
      } else {
        toast({ title: "Couldn't update password", description: e?.errors?.[0]?.message ?? e?.message ?? "Try again.", variant: "destructive" });
      }
    } finally {
      setPwBusy(false);
    }
  }

  // Warn before unloading the page when there are unsaved profile edits
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function navGuarded(href: string) {
    if (dirty) {
      setPendingNav(href);
    } else {
      setLocation(href);
    }
  }

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName ?? "");
      setLastName(profile.lastName ?? "");
      setPhone(profile.phone ?? "");
      setAddressLine1(profile.addressLine1 ?? "");
      setAddressLine2(profile.addressLine2 ?? "");
      setCity(profile.city ?? "");
      setStateOrProvince(profile.stateOrProvince ?? "");
      setPostalCode(profile.postalCode ?? "");
      setCountry(profile.country ?? "US");
      setDefaultDescription(profile.defaultDescription ?? "");
      setDefaultShippingPolicyId(profile.defaultShippingPolicyId ?? "");
      setDefaultReturnPolicyId(profile.defaultReturnPolicyId ?? "");
      setDefaultPaymentPolicyId(profile.defaultPaymentPolicyId ?? "");
      setMinPhotosRequired(profile.minPhotosRequired ?? 1);
      setAllowBestOffer(profile.allowBestOffer ?? true);
      setActiveTheme(profile.theme ?? "ios-blue");
      setDarkMode(profile.darkMode ?? false);
    }
  }, [profile]);

  // Load the saved default watch folder name (if any) for display.
  useEffect(() => {
    let cancelled = false;
    getDefaultWatchFolder()
      .then((saved) => { if (!cancelled) setDefaultWatchFolderName(saved?.name ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Check if eBay credentials are configured
  useEffect(() => {
    fetch("/api/ebay/credentials-status", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCredentialsConfigured(d.configured ?? false))
      .catch(() => setCredentialsConfigured(false));
  }, []);

  // Fetch the eBay authorize URL up front so the link's href points directly
  // at eBay (out of our PWA scope). Without this, installed PWAs treat the
  // link as in-scope and close the new window when it tries to leave for
  // eBay's domain.
  useEffect(() => {
    if (credentialsConfigured !== true) return;
    if (ebayAccount) return;
    let cancelled = false;
    fetch("/api/ebay/auth-url", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d?.url) setEbayAuthUrl(d.url); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [credentialsConfigured, ebayAccount]);

  // Handle return from eBay OAuth
  useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get("ebay_linked") === "1") {
      toast({ title: "eBay account linked!", description: "Your eBay seller account is now connected." });
      refetchEbay();
      queryClient.invalidateQueries({ queryKey: getGetEbayAccountQueryKey() });
      setLocation("/my-account", { replace: true });
    } else if (params.get("ebay_error")) {
      const errMap: Record<string, string> = {
        missing_code: "No authorization code received from eBay.",
        invalid_state: "Security validation failed. Please try again.",
        token_exchange_failed: "Failed to exchange token with eBay. Check credentials.",
        server_error: "A server error occurred. Please try again.",
      };
      toast({
        title: "eBay link failed",
        description: errMap[params.get("ebay_error")!] ?? params.get("ebay_error")!,
        variant: "destructive",
      });
      setLocation("/my-account", { replace: true });
    }
  }, [search]);

  function handleThemeChange(themeId: string) {
    setActiveTheme(themeId);
    applyTheme(themeId, darkMode);
    updateTheme.mutate({ data: { theme: themeId, darkMode } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() }),
    });
  }

  function handleDarkModeChange(val: boolean) {
    setDarkMode(val);
    applyTheme(activeTheme, val);
    updateTheme.mutate({ data: { theme: activeTheme, darkMode: val } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() }),
    });
  }

  function handleSaveProfile() {
    updateProfile.mutate(
      { data: {
        firstName, lastName,
        phone: phone || null,
        addressLine1: addressLine1 || null,
        addressLine2: addressLine2 || null,
        city: city || null,
        stateOrProvince: stateOrProvince || null,
        postalCode: postalCode || null,
        country: country || "US",
        defaultDescription: defaultDescription || null,
        defaultShippingPolicyId: defaultShippingPolicyId || null,
        defaultReturnPolicyId: defaultReturnPolicyId || null,
        defaultPaymentPolicyId: defaultPaymentPolicyId || null,
        minPhotosRequired,
        allowBestOffer,
      } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
          toast({ title: "Profile saved" });
          setDirty(false);
        },
        onError: () => toast({ title: "Error", description: "Could not save profile.", variant: "destructive" }),
      }
    );
  }

  // With top-level navigation, the PWA window itself goes to eBay. When the
  // user returns to the app, a fresh page load picks up the linked state, and
  // the OAuth callback redirects with ?ebay_linked=1 which fires the success
  // toast. No polling / postMessage / focus tracking needed.
  function handleLinkEbayClick() {
    // intentionally empty — the <a href> handles navigation
  }

  function handleUnlinkEbay() {
    unlinkEbay.mutate(undefined, {
      onSuccess: () => {
        queryClient.removeQueries({ queryKey: getGetEbayAccountQueryKey() });
        queryClient.setQueryData(getGetEbayAccountQueryKey(), undefined);
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListShippingPoliciesQueryKey() });
        toast({ title: "eBay account unlinked" });
      },
    });
  }

  function handleSyncPolicies() {
    syncPolicies.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListShippingPoliciesQueryKey() });
        toast({ title: "Shipping policies synced" });
      },
      onError: () => toast({ title: "Sync failed", description: "Make sure your eBay account is linked.", variant: "destructive" }),
    });
  }

  function handleSyncReturnPolicies() {
    syncReturnPolicies.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListReturnPoliciesQueryKey() });
        toast({ title: "Return policies synced" });
      },
      onError: () => toast({ title: "Sync failed", description: "Make sure your eBay account is linked.", variant: "destructive" }),
    });
  }

  function handleSyncPaymentPolicies() {
    syncPaymentPolicies.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPaymentPoliciesQueryKey() });
        toast({ title: "Payment policies synced" });
      },
      onError: () => toast({ title: "Sync failed", description: "Make sure your eBay account is linked.", variant: "destructive" }),
    });
  }

  return (
    <div className="min-h-screen bg-background fade-in">
      <header className="glass-panel sticky top-0 z-50 px-6 py-4 border-b">
        <div className="flex items-center gap-3">
          <button onClick={() => navGuarded("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors" title="Home">
            <House className="w-5 h-5" />
          </button>
          <button data-testid="btn-back" onClick={() => navGuarded("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors ml-3">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-widest">Settings</p>
            <h1 className="text-xl font-semibold">Settings</h1>
          </div>
          {dirty && (
            <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 rounded-full px-2 py-0.5 mr-2">
              Unsaved
            </span>
          )}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              data-testid="btn-sign-out"
              onClick={() => signOut(() => setLocation("/"))}
              className="text-muted-foreground rounded-xl"
            >
              <LogOut className="w-4 h-4 mr-2" />Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 pb-28 space-y-6">
        {/* Profile */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Profile</h2>
          {profileLoading ? (
            <div className="space-y-3"><Skeleton className="h-10 rounded-xl" /><Skeleton className="h-10 rounded-xl" /></div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>First Name</Label>
                  <Input data-testid="input-first-name" value={firstName} onChange={(e) => { setFirstName(e.target.value); setDirty(true); }} className="rounded-xl" />
                </div>
                <div className="space-y-1.5">
                  <Label>Last Name</Label>
                  <Input data-testid="input-last-name" value={lastName} onChange={(e) => { setLastName(e.target.value); setDirty(true); }} className="rounded-xl" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <div className="flex gap-2">
                  <Input value={primaryEmail?.emailAddress ?? ""} disabled className="rounded-xl opacity-60 flex-1" />
                  {primaryEmail && (
                    emailVerified ? (
                      <span
                        className="inline-flex items-center gap-1.5 px-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800/40 text-green-700 dark:text-green-400 text-xs font-semibold whitespace-nowrap"
                        title="Email verified"
                      >
                        <CheckCircle className="w-4 h-4" /> Verified
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={startEmailVerify}
                        disabled={verifyBusy}
                        className="rounded-xl whitespace-nowrap"
                        data-testid="btn-verify-email"
                      >
                        {verifyBusy ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Mail className="w-4 h-4 mr-1" />}
                        Verify now
                      </Button>
                    )
                  )}
                </div>
              </div>
              <div className="pt-2 border-t">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-3">Ship-From Address</h3>
                <p className="text-xs text-muted-foreground -mt-2 mb-3">Required by eBay to publish listings. Used as your inventory location.</p>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Street Address</Label>
                    <Input data-testid="input-address-line1" value={addressLine1} onChange={(e) => { setAddressLine1(e.target.value); setDirty(true); }} className="rounded-xl" placeholder="123 Main St" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Apt / Suite (optional)</Label>
                    <Input data-testid="input-address-line2" value={addressLine2} onChange={(e) => { setAddressLine2(e.target.value); setDirty(true); }} className="rounded-xl" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1.5 col-span-2">
                      <Label>City</Label>
                      <Input data-testid="input-city" value={city} onChange={(e) => { setCity(e.target.value); setDirty(true); }} className="rounded-xl" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>State</Label>
                      <Input data-testid="input-state" value={stateOrProvince} onChange={(e) => { setStateOrProvince(e.target.value.toUpperCase()); setDirty(true); }} maxLength={2} className="rounded-xl" placeholder="PA" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>ZIP</Label>
                      <Input data-testid="input-postal-code" value={postalCode} onChange={(e) => { setPostalCode(e.target.value); setDirty(true); }} className="rounded-xl" placeholder="17563" />
                    </div>
                  </div>
                </div>
              </div>
              {dirty && (
                <Button onClick={handleSaveProfile} disabled={updateProfile.isPending} className="rounded-xl w-full" data-testid="btn-save-profile">
                  {updateProfile.isPending ? "Saving..." : "Save Profile"}
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Password */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">
              {passwordEnabled ? "Change Password" : "Set Password"}
            </h2>
          </div>
          <p className="text-xs text-muted-foreground -mt-2">
            {passwordEnabled
              ? "Updating your password will sign you out of other devices."
              : "Your account was created via a social login. Set a password to enable email + password sign-in."}
          </p>
          <div className="space-y-3">
            {passwordEnabled && (
              <div className="space-y-1.5">
                <Label>Current password</Label>
                <div className="relative">
                  <Input
                    type={showCurrentPw ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="rounded-xl pr-10"
                    data-testid="input-current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
                    aria-label={showCurrentPw ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>New password</Label>
                <div className="relative">
                  <Input
                    type={showNewPw ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="rounded-xl pr-10"
                    placeholder="At least 8 characters"
                    data-testid="input-new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
                    aria-label={showNewPw ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Confirm new password</Label>
                <div className="relative">
                  <Input
                    type={showConfirmPw ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="rounded-xl pr-10"
                    data-testid="input-confirm-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
                    aria-label={showConfirmPw ? "Hide password" : "Show password"}
                    tabIndex={-1}
                  >
                    {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
            <Button
              onClick={handleChangePassword}
              disabled={pwBusy || !newPassword || !confirmPassword || (passwordEnabled && !currentPassword)}
              className="rounded-xl w-full"
              data-testid="btn-change-password"
            >
              {pwBusy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</> : (passwordEnabled ? "Update password" : "Set password")}
            </Button>
          </div>
        </div>

        {/* Theme */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Appearance</h2>
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-muted-foreground" />
              <Switch data-testid="switch-dark-mode" checked={darkMode} onCheckedChange={handleDarkModeChange} />
              <Moon className="w-4 h-4 text-muted-foreground" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {THEMES.map((theme) => (
              <button
                key={theme.id}
                data-testid={`btn-theme-${theme.id}`}
                onClick={() => handleThemeChange(theme.id)}
                className={`group relative flex flex-col items-center gap-2 p-3 rounded-xl border transition-all hover:shadow-sm ${
                  activeTheme === theme.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/30"
                }`}
              >
                <div className="w-8 h-8 rounded-full shadow-sm" style={{ backgroundColor: theme.color }} />
                <span className="text-[10px] font-medium text-center leading-tight">{theme.label}</span>
                {activeTheme === theme.id && <CheckCircle className="absolute top-1 right-1 w-3 h-3 text-primary" />}
              </button>
            ))}
          </div>
        </div>

        {/* eBay Account */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">eBay Integration</h2>

          {ebayAccount ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800/30">
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-green-800 dark:text-green-400">{ebayAccount.ebayUsername}</p>
                  <p className="text-xs text-green-600 dark:text-green-500 mt-0.5">
                    eBay seller account connected · Listings will be posted directly to eBay
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                data-testid="btn-unlink-ebay"
                onClick={handleUnlinkEbay}
                disabled={unlinkEbay.isPending}
                className="w-full rounded-xl text-destructive border-destructive/30 hover:bg-destructive/5"
              >
                <Unlink className="w-4 h-4 mr-2" />
                {unlinkEbay.isPending ? "Unlinking..." : "Unlink eBay Account"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {credentialsConfigured === false && <SetupGuide />}

              {credentialsConfigured === false ? (
                <Button data-testid="btn-link-ebay" className="w-full rounded-xl" disabled>
                  <img src="/logo.png" className="w-4 h-4 mr-2 rounded" alt="" />
                  Setup Required (see instructions above)
                </Button>
              ) : (
                <Button
                  asChild
                  data-testid="btn-link-ebay"
                  className="w-full rounded-xl"
                  disabled={!ebayAuthUrl}
                >
                  <a
                    href={ebayAuthUrl ?? "#"}
                    onClick={(e) => {
                      if (!ebayAuthUrl) {
                        e.preventDefault();
                        return;
                      }
                      handleLinkEbayClick();
                      // Top-level navigation. Required for installed PWAs on
                      // desktop Chrome — using target=_blank causes the new
                      // window to die when navigating cross-scope to eBay.
                    }}
                  >
                    {!ebayAuthUrl ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <img src="/logo.png" className="w-4 h-4 mr-2 rounded" alt="" />
                    )}
                    {!ebayAuthUrl ? "Preparing…" : "Continue to eBay sign-in"}
                  </a>
                </Button>
              )}

              {credentialsConfigured !== false && (
                <p className="text-xs text-muted-foreground text-center">
                  You'll be taken to eBay to sign in, then automatically returned to the app.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Shipping Policies */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Shipping Policies</h2>
            <Button
              size="sm"
              variant="outline"
              data-testid="btn-sync-policies"
              onClick={handleSyncPolicies}
              disabled={syncPolicies.isPending || !ebayAccount}
              className="rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncPolicies.isPending ? "animate-spin" : ""}`} />
              Sync from eBay
            </Button>
          </div>
          {!ebayAccount ? (
            <p className="text-sm text-muted-foreground">Link your eBay account first to sync shipping policies.</p>
          ) : shippingPolicies?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No policies yet. Click "Sync from eBay" to import them.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                You'll pick a shipping policy on each listing. Set a default below to pre-select one.
              </p>
              <div className="space-y-2">
                {shippingPolicies?.map((p) => (
                  <div key={p.policyId} className="flex items-center justify-between px-4 py-3 bg-muted/30 rounded-xl">
                    <div>
                      <p className="text-sm font-medium">{p.policyName}</p>
                      <p className="text-xs text-muted-foreground">{p.marketplaceId}</p>
                    </div>
                    {defaultShippingPolicyId === p.policyId && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Default</span>}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Default shipping policy for new listings</Label>
                <Select
                  value={defaultShippingPolicyId || "__none__"}
                  onValueChange={(v) => { setDefaultShippingPolicyId(v === "__none__" ? "" : v); setDirty(true); }}
                >
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {shippingPolicies?.map((p) => (
                      <SelectItem key={p.policyId} value={p.policyId}>{p.policyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Return Policies */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Return Policies</h2>
            <Button
              size="sm"
              variant="outline"
              data-testid="btn-sync-return-policies"
              onClick={handleSyncReturnPolicies}
              disabled={syncReturnPolicies.isPending || !ebayAccount}
              className="rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncReturnPolicies.isPending ? "animate-spin" : ""}`} />
              Sync from eBay
            </Button>
          </div>
          {!ebayAccount ? (
            <p className="text-sm text-muted-foreground">Link your eBay account first to sync return policies.</p>
          ) : returnPolicies?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No policies yet. Click "Sync from eBay" to import them.</p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                {returnPolicies?.map((p) => (
                  <div key={p.policyId} className="flex items-center justify-between px-4 py-3 bg-muted/30 rounded-xl">
                    <div>
                      <p className="text-sm font-medium">{p.policyName}</p>
                      <p className="text-xs text-muted-foreground">{p.marketplaceId}</p>
                    </div>
                    {defaultReturnPolicyId === p.policyId && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Default</span>}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Default return policy for new listings</Label>
                <Select
                  value={defaultReturnPolicyId || "__none__"}
                  onValueChange={(v) => { setDefaultReturnPolicyId(v === "__none__" ? "" : v); setDirty(true); }}
                >
                  <SelectTrigger className="rounded-xl" data-testid="select-default-return-policy"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {returnPolicies?.map((p) => (
                      <SelectItem key={p.policyId} value={p.policyId}>{p.policyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Payment Policies */}
        <div className="bg-card rounded-2xl border p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Payment Policies</h2>
            <Button
              size="sm"
              variant="outline"
              data-testid="btn-sync-payment-policies"
              onClick={handleSyncPaymentPolicies}
              disabled={syncPaymentPolicies.isPending || !ebayAccount}
              className="rounded-xl"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${syncPaymentPolicies.isPending ? "animate-spin" : ""}`} />
              Sync from eBay
            </Button>
          </div>
          {!ebayAccount ? (
            <p className="text-sm text-muted-foreground">Link your eBay account first to sync payment policies.</p>
          ) : paymentPolicies?.length === 0 ? (
            <p className="text-sm text-muted-foreground">No policies yet. Click "Sync from eBay" to import them.</p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                {paymentPolicies?.map((p) => (
                  <div key={p.policyId} className="flex items-center justify-between px-4 py-3 bg-muted/30 rounded-xl">
                    <div>
                      <p className="text-sm font-medium">{p.policyName}</p>
                      <p className="text-xs text-muted-foreground">{p.marketplaceId}</p>
                    </div>
                    {defaultPaymentPolicyId === p.policyId && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Default</span>}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Default payment policy for new listings</Label>
                <Select
                  value={defaultPaymentPolicyId || "__none__"}
                  onValueChange={(v) => { setDefaultPaymentPolicyId(v === "__none__" ? "" : v); setDirty(true); }}
                >
                  <SelectTrigger className="rounded-xl" data-testid="select-default-payment-policy"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {paymentPolicies?.map((p) => (
                      <SelectItem key={p.policyId} value={p.policyId}>{p.policyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Listing Defaults */}
        <div className="bg-card rounded-2xl border p-6 space-y-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest">Listing Defaults</h2>

          {/* Min photos required */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">Minimum Photos Required</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Photos required before a listing can be submitted</p>
              </div>
              <span className="text-2xl font-bold text-primary tabular-nums w-10 text-right">{minPhotosRequired}</span>
            </div>
            <input
              data-testid="slider-min-photos"
              type="range"
              min={1}
              max={24}
              value={minPhotosRequired}
              onChange={(e) => { setMinPhotosRequired(Number(e.target.value)); setDirty(true); }}
              className="w-full h-2 accent-primary rounded-full cursor-pointer"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>1</span>
              <span>6</span>
              <span>12</span>
              <span>18</span>
              <span>24</span>
            </div>
          </div>

          {/* Allow Best Offer */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label className="text-sm font-medium">Allow Best Offer</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Buyers can send offers to accept, counter, or decline.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowBestOffer}
              onClick={() => { setAllowBestOffer(v => !v); setDirty(true); }}
              data-testid="toggle-allow-best-offer"
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${allowBestOffer ? "bg-primary" : "bg-muted"}`}
            >
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${allowBestOffer ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>

          {/* Default watch folder */}
          <div className="space-y-3">
            <div>
              <Label className="text-sm font-medium">Default Photo Watch Folder</Label>
              <p className="text-xs text-muted-foreground mt-0.5">
                New photos saved to this folder appear automatically when creating a listing. Auto-resumes on every new listing. (Chrome or Edge, app open in its own tab.)
              </p>
            </div>
            {defaultWatchFolderName ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-sm font-medium truncate" data-testid="text-default-watch-folder">{defaultWatchFolderName}</span>
                </div>
                <button
                  type="button"
                  data-testid="btn-clear-watch-folder"
                  onClick={async () => {
                    try {
                      await clearDefaultWatchFolder();
                      setDefaultWatchFolderName(null);
                      toast({ title: "Default folder cleared" });
                    } catch {
                      toast({ title: "Couldn't clear folder", variant: "destructive" });
                    }
                  }}
                  className="text-muted-foreground hover:text-foreground shrink-0"
                  aria-label="Clear default folder"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl w-full"
                data-testid="btn-set-watch-folder"
                onClick={async () => {
                  if (!("showDirectoryPicker" in window)) {
                    toast({ title: "Not supported", description: "Folder watching requires Chrome or Edge.", variant: "destructive" });
                    return;
                  }
                  if (window !== window.top) {
                    toast({ title: "Open in a new tab", description: "Folder watching doesn't work inside embedded previews.", variant: "destructive" });
                    window.open(window.location.href, "_blank");
                    return;
                  }
                  try {
                    const dirHandle = await (window as any).showDirectoryPicker({ mode: "read" });
                    await saveDefaultWatchFolder(dirHandle, dirHandle.name);
                    setDefaultWatchFolderName(dirHandle.name);
                    toast({ title: `Default folder set`, description: dirHandle.name });
                  } catch (e: any) {
                    if (e?.name !== "AbortError") {
                      toast({ title: "Couldn't open folder", description: "Use Chrome or Edge in a dedicated tab.", variant: "destructive" });
                    }
                  }
                }}
              >
                <FolderOpen className="w-4 h-4 mr-2" />
                Choose folder
              </Button>
            )}
          </div>

          {/* Default description */}
          <div className="space-y-2">
            <Label>Default Description Template</Label>
            <Textarea
              data-testid="textarea-default-description"
              placeholder="Enter a default description pre-filled on new listings..."
              className="resize-none rounded-xl min-h-[100px]"
              value={defaultDescription}
              onChange={(e) => { setDefaultDescription(e.target.value); setDirty(true); }}
            />
            {defaultDescription.trim() && (
              <div className="rounded-xl border bg-muted/30 px-4 py-3 space-y-1">
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">Preview</p>
                <p className="text-sm whitespace-pre-line leading-relaxed">{defaultDescription}</p>
              </div>
            )}
          </div>

          {dirty && (
            <Button onClick={handleSaveProfile} disabled={updateProfile.isPending} className="rounded-xl w-full">
              {updateProfile.isPending ? "Saving..." : "Save"}
            </Button>
          )}
        </div>
      </main>

      {/* Verification code modal */}
      <Dialog open={verifyOpen} onOpenChange={(o) => { if (!o) { setVerifyOpen(false); setVerifyCode(""); setVerifyError(null); } }}>
        <DialogContent className="rounded-2xl sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              Verify your email
            </DialogTitle>
            <DialogDescription>
              We sent a 6-digit code to <span className="font-semibold text-foreground">{verifyDest}</span>. Enter it below to confirm.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              autoFocus
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              placeholder="••••••"
              value={verifyCode}
              onChange={(e) => { setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setVerifyError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && verifyCode.length >= 4) submitVerifyCode(); }}
              className="rounded-xl text-center text-2xl tracking-[0.5em] font-mono h-14"
              data-testid="input-verify-code"
            />
            {verifyError && <p className="text-xs text-destructive text-center">{verifyError}</p>}
            <button
              type="button"
              onClick={() => startEmailVerify()}
              disabled={verifyBusy}
              className="w-full text-xs text-muted-foreground hover:text-foreground transition"
            >
              Didn't get it? Resend code
            </button>
          </div>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" onClick={() => setVerifyOpen(false)} className="rounded-xl">Cancel</Button>
            <Button
              onClick={submitVerifyCode}
              disabled={verifyBusy || verifyCode.length < 4}
              className="rounded-xl"
              data-testid="btn-confirm-verify"
            >
              {verifyBusy ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Verifying…</> : "Verify"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unsaved-changes confirmation */}
      <AlertDialog open={pendingNav !== null} onOpenChange={(o) => !o && setPendingNav(null)}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>You have unsaved profile changes. Leaving now will discard them.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl">Stay</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive hover:bg-destructive/90"
              onClick={() => {
                const href = pendingNav!;
                setPendingNav(null);
                setDirty(false);
                setLocation(href);
              }}
            >
              Discard &amp; Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
