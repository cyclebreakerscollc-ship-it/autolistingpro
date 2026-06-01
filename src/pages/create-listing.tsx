import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useSearch } from "wouter";
import {
  useGetVehicle, useCreateListing, useSubmitListing,
  useGetListing, useUpdateListing, useListListings,
  useListShippingPolicies, useListReturnPolicies, useListPaymentPolicies,
  useGetMyProfile, getListListingsQueryKey, suggestEbayCategories,
  generateListingTitle,
} from "@workspace/api-client-react";
import type { SuggestEbayCategories200Item } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, House, Camera, Upload, FolderOpen, CircleDot, Star, Crop, RotateCcw, RotateCw, Sun, SlidersHorizontal, Trash2, Plus, Minus, ChevronDown, ChevronLeft, ChevronRight, X, Loader2, Sparkles, RefreshCw, Info } from "lucide-react";
import { ToastAction } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getDefaultWatchFolder,
  saveDefaultWatchFolder,
  ensureReadPermission,
} from "@/lib/watch-folder-store";

/**
 * Compute the next SKU in sequence given a previous SKU.
 * - Pure numeric: "10" -> "11"
 * - Prefixed: "SKU-001" -> "SKU-002" (preserves prefix and zero-padding)
 * - Trailing number: "ABC42" -> "ABC43"
 * - No trailing number: returns null (caller should leave field blank)
 */
function nextSku(prev: string | null | undefined): string | null {
  if (!prev) return null;
  const trimmed = prev.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(.*?)(\d+)(\D*)$/);
  if (!match) return null;
  const [, prefix, numStr, suffix] = match;
  const next = (BigInt(numStr) + 1n).toString();
  const padded = next.length < numStr.length ? next.padStart(numStr.length, "0") : next;
  return `${prefix}${padded}${suffix}`;
}

export default function CreateListing() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const vehicleId = params.get("vehicleId") ? parseInt(params.get("vehicleId")!) : undefined;
  const listingId = params.get("listingId") ? parseInt(params.get("listingId")!) : undefined;
  const isEditMode = !!listingId;

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Vehicle data
  const { data: vehicle } = useGetVehicle(vehicleId!, {
    query: { enabled: !!vehicleId } as any,
  });
  const { data: shippingPolicies } = useListShippingPolicies();
  const { data: returnPolicies } = useListReturnPolicies();
  const { data: paymentPolicies } = useListPaymentPolicies();

  // Legacy file-capture ref (mobile fallback)
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Live camera (getUserMedia)
  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [cameraError, setCameraError] = useState<string>("");
  const [cameraScanning, setCameraScanning] = useState(false);
  const [showCameraHelp, setShowCameraHelp] = useState(false);

  // Enumerate available cameras. Before permission is granted, labels are
  // empty strings but deviceIds are populated — this is enough to attempt
  // a stream. After permission labels fill in automatically.
  const loadCameraDevices = useCallback(async () => {
    setCameraScanning(true);
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      setCameraDevices(cams);
      setSelectedCameraId((prev) => {
        if (!prev && cams.length > 0) return cams[0].deviceId;
        return prev;
      });
      return cams;
    } catch {
      return [];
    } finally {
      setCameraScanning(false);
    }
  }, []);

  // Scan for cameras when the component mounts so the selector is populated
  useEffect(() => { loadCameraDevices(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const stopCamera = useCallback(() => {
    setCameraActive(false);
    setCameraError("");
    setCameraStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const startCamera = useCallback(async (deviceId?: string) => {
    setCameraError("");
    setShowCameraHelp(false);
    // Stop any existing stream first
    setCameraStream((prev) => {
      if (prev) prev.getTracks().forEach((t) => t.stop());
      return null;
    });
    try {
      // Don't use facingMode on desktop — it's a mobile hint and causes
      // NotFoundError on many USB/DSLR cameras. Use deviceId when available,
      // otherwise just request any video device.
      const videoConstraint: MediaTrackConstraints = deviceId
        ? { deviceId: { exact: deviceId } }
        : { width: { ideal: 1920 }, height: { ideal: 1080 } };
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: false,
      });
      setCameraStream(stream);
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
      // Refresh device list — labels are now visible after permission grant
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      setCameraDevices(cams);
      setSelectedCameraId((prev) => {
        if (!prev && cams.length > 0) return cams[0].deviceId;
        return prev;
      });
    } catch (err: any) {
      const isNoDevice = err?.name === "NotFoundError" || err?.name === "DevicesNotFoundError";
      const isDenied  = err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      const msg = isDenied
        ? "Camera permission denied — click the camera icon in your browser's address bar to allow access."
        : isNoDevice
          ? "No compatible camera found. See setup tips below."
          : `Could not start camera: ${err?.message ?? err?.name ?? "unknown error"}`;
      setCameraError(msg);
      setCameraActive(false);
      if (isNoDevice) setShowCameraHelp(true);
    }
  }, []);

  const captureFromCamera = useCallback(async () => {
    const video = videoRef.current;
    const canvas = captureCanvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    try {
      const raw = canvas.toDataURL("image/jpeg", 0.92);
      const compressed = await compressDataUrl(raw);
      setPhotos((prev) => {
        const next = [...prev, compressed];
        // Show the just-taken photo in the big preview spot.
        setPrimaryPhoto(next.length - 1);
        return next;
      });
      setPhotoFilters((prev) => [...prev, { brightness: 100, contrast: 100 }]);
    } catch {
      toast({ title: "Capture failed", description: "Could not read frame.", variant: "destructive" });
    }
  }, []);

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-attach stream to video element when it mounts while camera is already active
  useEffect(() => {
    if (cameraActive && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive, cameraStream]);

  // Watch folder (tethered shooting)
  const [watchingFolder, setWatchingFolder] = useState(false);
  const [watchFolderName, setWatchFolderName] = useState<string>("");
  const watchIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const seenFilesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    return () => {
      if (watchIntervalRef.current) clearInterval(watchIntervalRef.current);
    };
  }, []);

  // Auto-resume the user's saved default watch folder on mount. The folder stays
  // changeable from within the listing screen. Requires a real (non-embedded)
  // browser tab and an explicit permission re-grant from the browser.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!("showDirectoryPicker" in window)) return;
        if (window !== window.top) return; // blocked in embedded previews
        const saved = await getDefaultWatchFolder();
        if (cancelled || !saved?.handle) return;
        const ok = await ensureReadPermission(saved.handle);
        if (cancelled || !ok) return;
        await beginWatching(saved.handle, { announce: false });
      } catch {
        // Best-effort; user can start watching manually.
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Photos
  const [vehicleDetailsOpen, setVehicleDetailsOpen] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [panelWidth, setPanelWidth] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const saved = Number(localStorage.getItem("alp:listing-panel-width"));
    return Number.isFinite(saved) && saved > 0 ? saved : null;
  });
  const draggingRef = useRef(false);

  useEffect(() => {
    function onMove(e: MouseEvent | TouchEvent) {
      if (!draggingRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const clientX =
        "touches" in e ? e.touches[0]?.clientX ?? 0 : (e as MouseEvent).clientX;
      const raw = clientX - rect.left;
      const min = 320;
      const max = Math.max(min + 100, rect.width - 360);
      const next = Math.min(max, Math.max(min, raw));
      setPanelWidth(next);
    }
    function onUp() {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      try {
        if (panelWidth) localStorage.setItem("alp:listing-panel-width", String(panelWidth));
      } catch {}
    }
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onUp);
    };
  }, [panelWidth]);

  function startDrag() {
    draggingRef.current = true;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  }

  const [photos, setPhotos] = useState<string[]>([]);
  const [primaryPhoto, setPrimaryPhoto] = useState<number>(0);
  const [photoFilters, setPhotoFilters] = useState<{ brightness: number; contrast: number }[]>([]);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropRatio, setCropRatio] = useState("free");
  const [cropBox, setCropBox] = useState({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
  const [dragOrigin, setDragOrigin] = useState({ mx: 0, my: 0, box: { x: 0, y: 0, w: 0, h: 0 } });
  const [imgDisplayRect, setImgDisplayRect] = useState({ x: 0, y: 0, w: 600, h: 450 });

  // Form fields
  const [title, setTitle] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [price, setPrice] = useState("");
  const [partManufacturer, setPartManufacturer] = useState("");
  // Curated list of common eBay Motors Parts & Accessories leaf categories,
  // shown by default in the Browse dialog. Verified leaf IDs.
  const COMMON_CATEGORIES: SuggestEbayCategories200Item[] = [
    { categoryId: "33615", categoryName: "Engines", path: "eBay Motors › Car & Truck Parts › Engines & Engine Parts" },
    { categoryId: "171115", categoryName: "Automatic Transmission", path: "eBay Motors › Car & Truck Parts › Transmission & Drivetrain" },
    { categoryId: "57357", categoryName: "Brake Pads", path: "eBay Motors › Car & Truck Parts › Brakes & Brake Parts" },
    { categoryId: "33590", categoryName: "Shocks, Struts & Assemblies", path: "eBay Motors › Car & Truck Parts › Steering & Suspension" },
    { categoryId: "33710", categoryName: "Headlight Assemblies", path: "eBay Motors › Car & Truck Parts › Lighting & Lamps" },
    { categoryId: "33716", categoryName: "Tail Light Assemblies", path: "eBay Motors › Car & Truck Parts › Lighting & Lamps" },
    { categoryId: "33640", categoryName: "Bumpers & Reinforcements", path: "eBay Motors › Car & Truck Parts › Exterior › Bumpers" },
    { categoryId: "33644", categoryName: "Fenders", path: "eBay Motors › Car & Truck Parts › Exterior › Panels" },
    { categoryId: "33646", categoryName: "Hood Panels", path: "eBay Motors › Car & Truck Parts › Exterior › Hoods" },
    { categoryId: "262161", categoryName: "Mirror Assemblies", path: "eBay Motors › Car & Truck Parts › Exterior › Side View Mirrors" },
    { categoryId: "33702", categoryName: "Seat Covers", path: "eBay Motors › Car & Truck Parts › Interior › Seats" },
    { categoryId: "33602", categoryName: "Radiators", path: "eBay Motors › Car & Truck Parts › Engine Cooling Components" },
    { categoryId: "33555", categoryName: "Fuel Pumps & Sending Units", path: "eBay Motors › Car & Truck Parts › Air & Fuel Delivery" },
    { categoryId: "33636", categoryName: "Mufflers & Resonators", path: "eBay Motors › Car & Truck Parts › Exhaust & Emission Systems" },
    { categoryId: "177697", categoryName: "Alternators & Generators", path: "eBay Motors › Car & Truck Parts › Starters, Alternators, ECUs & Wiring" },
    { categoryId: "177699", categoryName: "Starter Motors", path: "eBay Motors › Car & Truck Parts › Starters, Alternators, ECUs & Wiring" },
    { categoryId: "33596", categoryName: "ECUs & Computer Modules", path: "eBay Motors › Car & Truck Parts › Starters, Alternators, ECUs & Wiring" },
    { categoryId: "179684", categoryName: "Other Wheel & Tire Parts", path: "eBay Motors › Car & Truck Parts › Wheels, Tires & Parts" },
    { categoryId: "147699", categoryName: "Motorcycle Wheels & Rims", path: "eBay Motors › Motorcycle & Scooter Parts › Wheels, Tires & Parts" },
    { categoryId: "178000", categoryName: "Motorcycle Silencers, Mufflers & Baffles", path: "eBay Motors › Motorcycle & Scooter Parts › Exhaust & Emission Systems" },
    { categoryId: "9886", categoryName: "Other Car & Truck Parts & Accessories", path: "eBay Motors › Car & Truck Parts & Accessories › Other" },
    { categoryId: "179753", categoryName: "Other Motorcycle & Scooter Parts & Accessories", path: "eBay Motors › Motorcycle & Scooter Parts & Accessories › Other" },
  ];
  const [categoryId, setCategoryId] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categorySuggestions, setCategorySuggestions] = useState<SuggestEbayCategories200Item[]>(COMMON_CATEGORIES);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [categoryAutofillLoading, setCategoryAutofillLoading] = useState(false);
  const [aiTitleLoading, setAiTitleLoading] = useState(false);
  const [draggedPhotoIdx, setDraggedPhotoIdx] = useState<number | null>(null);
  const [mpn, setMpn] = useState("");
  const [sku, setSku] = useState("");
  const [dimL, setDimL] = useState("");
  const [dimW, setDimW] = useState("");
  const [dimH, setDimH] = useState("");
  const [weight, setWeight] = useState("");
  const [shippingPolicyId, setShippingPolicyId] = useState("");
  const [shippingPolicyName, setShippingPolicyName] = useState("");
  const [returnPolicyId, setReturnPolicyId] = useState("");
  const [returnPolicyName, setReturnPolicyName] = useState("");
  const [paymentPolicyId, setPaymentPolicyId] = useState("");
  const [paymentPolicyName, setPaymentPolicyName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [shakeTick, setShakeTick] = useState(0);
  const fieldCls = (key: string) =>
    fieldErrors[key] ? `field-error animate-shake` : "";
  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _, ...rest } = prev;
      return rest;
    });
  };
  // Re-trigger shake animation each submit by remounting the inputs via key bump.
  // Using shakeTick as a CSS animation reset by toggling a data attribute.
  useEffect(() => {
    if (shakeTick === 0) return;
    const t = setTimeout(() => {
      // strip animation class after it plays so it can replay on next failed submit
      document.querySelectorAll<HTMLElement>(".animate-shake").forEach((el) => {
        el.classList.remove("animate-shake");
        // force reflow then re-add only if still in error state next submit
        void el.offsetWidth;
      });
    }, 500);
    return () => clearTimeout(t);
  }, [shakeTick]);

  const { data: profile } = useGetMyProfile();

  const createListing = useCreateListing();
  const submitListing = useSubmitListing();
  const updateListing = useUpdateListing();
  const { data: existingListing } = useGetListing(listingId!, {
    query: { enabled: isEditMode } as any,
  });
  const { data: allListings } = useListListings({}, {
    query: { enabled: !isEditMode } as any,
  });
  const skuTouchedRef = useRef(false);

  // Load existing listing into form when editing — only once on first load,
  // not on subsequent refetches (which would wipe newly uploaded photos).
  const loadedExistingRef = useRef(false);
  useEffect(() => {
    if (!existingListing || !isEditMode) return;
    if (loadedExistingRef.current) return;
    loadedExistingRef.current = true;
    setTitle(existingListing.title ?? "");
    setCustomDescription(existingListing.customDescription ?? "");
    setPrice(existingListing.price != null ? String(existingListing.price) : "");
    setPartManufacturer(existingListing.partManufacturer ?? "");
    if (existingListing.categoryId) {
      setCategoryId(existingListing.categoryId);
      setCategoryName(existingListing.categoryName ?? "");
    }
    setMpn(existingListing.mpn ?? "");
    setSku(existingListing.sku ?? "");
    setDimL(existingListing.packageLengthIn != null ? String(existingListing.packageLengthIn) : "");
    setDimW(existingListing.packageWidthIn != null ? String(existingListing.packageWidthIn) : "");
    setDimH(existingListing.packageHeightIn != null ? String(existingListing.packageHeightIn) : "");
    setWeight(existingListing.packageWeightLbs != null ? String(existingListing.packageWeightLbs) : "");
    setShippingPolicyId(existingListing.shippingPolicyId ?? "");
    setShippingPolicyName(existingListing.shippingPolicyName ?? "");
    setReturnPolicyId(existingListing.returnPolicyId ?? "");
    setReturnPolicyName(existingListing.returnPolicyName ?? "");
    setPaymentPolicyId(existingListing.paymentPolicyId ?? "");
    setPaymentPolicyName(existingListing.paymentPolicyName ?? "");
    setPhotos(existingListing.imageUrls ?? []);
    if (existingListing.primaryImageUrl && existingListing.imageUrls) {
      const idx = existingListing.imageUrls.indexOf(existingListing.primaryImageUrl);
      if (idx >= 0) setPrimaryPhoto(idx);
    }
  }, [existingListing, isEditMode]);

  // Auto-populate title from vehicle
  useEffect(() => {
    if (vehicle && !title) {
      setTitle(`${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.submodel ? " " + vehicle.submodel : ""}`);
    }
  }, [vehicle]);

  // Pre-fill custom description from the user's default template — exactly
  // once per page mount, only for new listings, and only when the field is
  // still empty. Guarded by a ref so re-renders never clobber typed text.
  const descriptionAutofilledRef = useRef(false);
  useEffect(() => {
    if (isEditMode) return;
    if (descriptionAutofilledRef.current) return;
    if (!profile?.defaultDescription) return;
    if (customDescription) return;
    descriptionAutofilledRef.current = true;
    setCustomDescription(profile.defaultDescription);
  }, [profile, isEditMode, customDescription]);

  // Pre-fill the user's default shipping policy on new listings (the user
  // can change it on this page before submitting).
  useEffect(() => {
    if (isEditMode) return;
    if (profile?.defaultShippingPolicyId && !shippingPolicyId && shippingPolicies?.length) {
      const p = shippingPolicies.find((x) => x.policyId === profile.defaultShippingPolicyId);
      if (p) { setShippingPolicyId(p.policyId); setShippingPolicyName(p.policyName); }
    }
  }, [profile, shippingPolicies, isEditMode]);

  // Auto-suggest an eBay leaf category from the title (debounced). Skips
  // if the user has already typed/picked a category, or in edit mode where
  // we restored an existing one. Always refreshes the suggestion list so
  // the picker dropdown has fresh options.
  // Search categories from inside the Browse dialog. Empty query → show
  // the curated common-categories list. Debounced.
  useEffect(() => {
    const q = categorySearch.trim();
    if (!q) {
      setCategorySuggestions(COMMON_CATEGORIES);
      return;
    }
    const handle = setTimeout(async () => {
      try {
        setCategoryLoading(true);
        const list = await suggestEbayCategories({ q });
        setCategorySuggestions(list.length > 0 ? list : COMMON_CATEGORIES);
      } catch {
        setCategorySuggestions(COMMON_CATEGORIES);
      } finally {
        setCategoryLoading(false);
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [categorySearch]);

  // Always apply the user's default return + payment policies. No more
  // per-shipping-policy auto-linking — one return + one payment for every
  // listing, set on the My Account page.
  useEffect(() => {
    if (isEditMode) return;
    if (!profile) return;
    if (profile.defaultReturnPolicyId && returnPolicies?.length) {
      const r = returnPolicies.find((x) => x.policyId === profile.defaultReturnPolicyId);
      if (r) { setReturnPolicyId(r.policyId); setReturnPolicyName(r.policyName); }
    }
    if (profile.defaultPaymentPolicyId && paymentPolicies?.length) {
      const p = paymentPolicies.find((x) => x.policyId === profile.defaultPaymentPolicyId);
      if (p) { setPaymentPolicyId(p.policyId); setPaymentPolicyName(p.policyName); }
    }
  }, [profile, returnPolicies, paymentPolicies, isEditMode]);

  // Auto-fill SKU as the next sequential value, following the user's own SKU
  // scheme. Primary source is the last SKU the user actually typed (saved on
  // their profile when a listing is created); we fall back to scanning past
  // listings if the profile value isn't available yet.
  // Only runs for new listings, when the user hasn't typed anything yet, and a
  // draft hasn't restored a SKU.
  useEffect(() => {
    if (isEditMode) return;
    if (skuTouchedRef.current) return;
    if (sku) return;

    // 1. Prefer the user's last typed SKU from their profile.
    const profileLast = (profile as any)?.lastSku;
    if (profileLast && String(profileLast).trim() !== "") {
      const candidate = nextSku(profileLast);
      if (candidate) { setSku(candidate); return; }
    }

    // 2. Fall back to the most recent listing that has a SKU.
    if (!Array.isArray(allListings) || allListings.length === 0) return;
    const sorted = [...allListings].sort((a: any, b: any) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : (a.id ?? 0);
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : (b.id ?? 0);
      return tb - ta;
    });
    const lastWithSku = sorted.find((l: any) => l.sku && String(l.sku).trim() !== "");
    if (!lastWithSku) return;
    const candidate = nextSku(lastWithSku.sku);
    if (candidate) setSku(candidate);
  }, [allListings, isEditMode, sku, profile]);

  // Initialize crop box when modal opens
  useEffect(() => {
    if (!cropModalOpen || !photos[primaryPhoto]) return;
    const img = new Image();
    img.onload = () => {
      const containerW = 600, containerH = 450;
      const scale = Math.min(containerW / img.width, containerH / img.height);
      const displayW = img.width * scale;
      const displayH = img.height * scale;
      setImgDisplayRect({
        x: (containerW - displayW) / 2,
        y: (containerH - displayH) / 2,
        w: displayW,
        h: displayH,
      });
      setCropBox({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
      setCropRatio("free");
    };
    img.src = photos[primaryPhoto];
  }, [cropModalOpen]);

  function handleCropMouseDown(e: React.MouseEvent, handle: string) {
    e.preventDefault();
    e.stopPropagation();
    setActiveHandle(handle);
    setDragOrigin({ mx: e.clientX, my: e.clientY, box: { ...cropBox } });
  }

  function handleCropMouseMove(e: React.MouseEvent) {
    if (!activeHandle) return;
    const { mx, my, box } = dragOrigin;
    const dx = (e.clientX - mx) / imgDisplayRect.w;
    const dy = (e.clientY - my) / imgDisplayRect.h;
    let { x, y, w, h } = box;

    if (activeHandle === "move") {
      x = Math.max(0, Math.min(1 - w, box.x + dx));
      y = Math.max(0, Math.min(1 - h, box.y + dy));
    } else {
      if (activeHandle.includes("w")) {
        const nx = Math.max(0, Math.min(box.x + box.w - 0.05, box.x + dx));
        w = box.w - (nx - box.x);
        x = nx;
      }
      if (activeHandle.includes("e")) {
        w = Math.max(0.05, Math.min(1 - x, box.w + dx));
      }
      if (activeHandle.includes("n")) {
        const ny = Math.max(0, Math.min(box.y + box.h - 0.05, box.y + dy));
        h = box.h - (ny - box.y);
        y = ny;
      }
      if (activeHandle.includes("s")) {
        h = Math.max(0.05, Math.min(1 - y, box.h + dy));
      }
      if (cropRatio !== "free") {
        const ratioMap: Record<string, number> = { "1:1": 1, "4:3": 4 / 3, "3:2": 3 / 2, "16:9": 16 / 9 };
        const target = ratioMap[cropRatio];
        if (target) h = (w * imgDisplayRect.w) / (target * imgDisplayRect.h);
      }
    }

    setCropBox({
      x: Math.max(0, x),
      y: Math.max(0, y),
      w: Math.min(1 - Math.max(0, x), Math.max(0.05, w)),
      h: Math.min(1 - Math.max(0, y), Math.max(0.05, h)),
    });
  }

  function handleCropMouseUp() {
    setActiveHandle(null);
  }

  async function startWatchFolder() {
    if (!("showDirectoryPicker" in window)) {
      toast({ title: "Not supported", description: "Open the app directly in Chrome or Edge — folder watching requires a real browser tab.", variant: "destructive" });
      return;
    }

    // showDirectoryPicker is blocked in cross-origin iframes — detect this upfront
    const isEmbedded = window !== window.top;
    if (isEmbedded) {
      const appUrl = window.location.href;
      toast({
        title: "Open in a new tab",
        description: "Folder watching doesn't work inside embedded previews. Click the link below to open the app directly.",
        variant: "destructive",
        duration: 8000,
      });
      // Open the app URL in a new tab so the user can use it directly
      window.open(appUrl, "_blank");
      return;
    }

    try {
      const dirHandle = await (window as any).showDirectoryPicker({ mode: "read" });
      // Remember this folder as the user's default so it auto-resumes next time.
      try {
        await saveDefaultWatchFolder(dirHandle, dirHandle.name);
      } catch {
        // Persistence is best-effort; watching still works this session.
      }
      await beginWatching(dirHandle, { announce: true });
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        toast({ title: "Couldn't open folder", description: "Make sure you're using Chrome or Edge and the app is open in its own tab.", variant: "destructive" });
      }
      // AbortError = user cancelled picker — silently ignore
    }
  }

  // Shared watcher setup used by both the picker flow and auto-resume on mount.
  async function beginWatching(
    dirHandle: FileSystemDirectoryHandle,
    opts: { announce?: boolean } = {},
  ) {
    setWatchFolderName(dirHandle.name);
    seenFilesRef.current = new Set();

    // Snapshot existing files so we don't re-import them
    for await (const [name] of (dirHandle as any).entries()) {
      seenFilesRef.current.add(name);
    }

    setWatchingFolder(true);
    if (opts.announce) {
      toast({ title: `Watching "${dirHandle.name}"`, description: "New photos will appear automatically when taken." });
    }

    if (watchIntervalRef.current) clearInterval(watchIntervalRef.current);
    watchIntervalRef.current = setInterval(async () => {
      try {
        for await (const [name, handle] of (dirHandle as any).entries()) {
          if (seenFilesRef.current.has(name)) continue;
          if (!/\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name)) continue;
          seenFilesRef.current.add(name);
          const file = await (handle as any).getFile();
          const reader = new FileReader();
          reader.onload = async (ev) => {
            if (ev.target?.result) {
              const compressed = await compressDataUrl(ev.target.result as string);
              setPhotos((prev) => {
                const next = [...prev, compressed];
                setPrimaryPhoto(next.length - 1);
                return next;
              });
              setPhotoFilters((prev) => [...prev, { brightness: 100, contrast: 100 }]);
            }
          };
          reader.readAsDataURL(file);
        }
      } catch {
        stopWatchFolder();
      }
    }, 1500);
  }

  function stopWatchFolder() {
    if (watchIntervalRef.current) {
      clearInterval(watchIntervalRef.current);
      watchIntervalRef.current = null;
    }
    setWatchingFolder(false);
    setWatchFolderName("");
  }

  const readFileAsDataUrl = (file: Blob) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const result = ev.target?.result;
        if (typeof result === "string") resolve(result);
        else reject(new Error("Unexpected reader result"));
      };
      reader.onerror = () => reject(reader.error ?? new Error("Read failed"));
      reader.readAsDataURL(file);
    });

  // Resize + recompress incoming photos so the upload payload always stays well
  // under any upstream proxy size limit. Targets the eBay max image dimension
  // (1600px on the long edge) at JPEG quality 0.85 — visually indistinguishable
  // from the source but typically 200–600 KB per photo.
  const compressDataUrl = (dataUrl: string, maxDim = 1600, quality = 0.85) =>
    new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const longest = Math.max(img.width, img.height);
        const scale = longest > maxDim ? maxDim / longest : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) { resolve(dataUrl); return; }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    for (const file of files) {
      try {
        const isHeic =
          /\.(heic|heif)$/i.test(file.name) ||
          /heic|heif/i.test(file.type);
        let blob: Blob = file;
        if (isHeic) {
          const heic2any = (await import("heic2any")).default;
          const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
          blob = Array.isArray(converted) ? converted[0] : converted;
        }
        const rawDataUrl = await readFileAsDataUrl(blob);
        if (!rawDataUrl.startsWith("data:image")) {
          throw new Error("Not an image");
        }
        const dataUrl = await compressDataUrl(rawDataUrl);
        setPhotos((prev) => {
          const next = [...prev, dataUrl];
          // Newly uploaded photo jumps into the big preview spot.
          setPrimaryPhoto(next.length - 1);
          return next;
        });
      } catch (err) {
        toast({
          title: "Couldn't read photo",
          description: file.name,
          variant: "destructive",
        });
      }
    }
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    setPhotoFilters((prev) => prev.filter((_, i) => i !== idx));
    if (primaryPhoto >= photos.length - 1) setPrimaryPhoto(Math.max(0, photos.length - 2));
  };

  // Reorder by drag-and-drop: move the photo at `from` to position `to`,
  // shifting everything between. Keeps the primary star pointing at the
  // same underlying photo.
  const reorderPhoto = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= photos.length || to >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setPhotoFilters((prev) => {
      const next = [...prev];
      if (next[from] !== undefined) {
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
      }
      return next;
    });
    setPrimaryPhoto((prev) => {
      if (prev === from) return to;
      if (from < prev && to >= prev) return prev - 1;
      if (from > prev && to <= prev) return prev + 1;
      return prev;
    });
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
    setPhotoFilters((prev) => {
      const next = [...prev];
      const a = next[idx];
      const b = next[target];
      if (a !== undefined || b !== undefined) {
        next[idx] = b as any;
        next[target] = a as any;
      }
      return next;
    });
    // Keep primary marker on the same photo as it moves
    if (primaryPhoto === idx) setPrimaryPhoto(target);
    else if (primaryPhoto === target) setPrimaryPhoto(idx);
  };

  const clearAllPhotos = () => {
    if (photos.length === 0) return;
    if (!window.confirm(`Remove all ${photos.length} photo${photos.length === 1 ? "" : "s"}?`)) return;
    setPhotos([]);
    setPhotoFilters([]);
    setPrimaryPhoto(0);
  };

  function getFilterStyle(idx: number): string | undefined {
    const f = photoFilters[idx];
    if (!f) return undefined;
    return `brightness(${f.brightness}%) contrast(${f.contrast}%)`;
  }

  function adjustFilter(key: "brightness" | "contrast", delta: number) {
    setPhotoFilters((prev) => {
      const next = [...prev];
      const cur = next[primaryPhoto] ?? { brightness: 100, contrast: 100 };
      next[primaryPhoto] = { ...cur, [key]: Math.max(10, Math.min(300, cur[key] + delta)) };
      return next;
    });
  }

  async function rotatePhoto(deg: number) {
    if (!photos[primaryPhoto]) return;
    const src = photos[primaryPhoto];
    const result = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.height;
        canvas.height = img.width;
        const ctx = canvas.getContext("2d")!;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = src;
    });
    setPhotos((prev) => prev.map((p, i) => (i === primaryPhoto ? result : p)));
  }

  async function applyCropToPhoto() {
    if (!photos[primaryPhoto]) return;
    const src = photos[primaryPhoto];
    const result = await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const sx = Math.round(cropBox.x * img.width);
        const sy = Math.round(cropBox.y * img.height);
        const sw = Math.round(Math.min(cropBox.w * img.width, img.width - sx));
        const sh = Math.round(Math.min(cropBox.h * img.height, img.height - sy));
        const canvas = document.createElement("canvas");
        canvas.width = sw;
        canvas.height = sh;
        canvas.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = src;
    });
    setPhotos((prev) => prev.map((p, i) => (i === primaryPhoto ? result : p)));
    setCropModalOpen(false);
  }

  // Build auto-populated vehicle description
  function buildVehicleDescription() {
    if (!vehicle) return "";
    const lines: string[] = [];
    if (vehicle.year || vehicle.make || vehicle.model) lines.push(`Vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.submodel ? " " + vehicle.submodel : ""}`);
    if (vehicle.condition) lines.push(`Condition: ${vehicle.condition}`);
    if (vehicle.mileage) lines.push(`Mileage: ${vehicle.mileage.toLocaleString()} miles`);
    if (vehicle.color) lines.push(`Color: ${vehicle.color}`);
    if (vehicle.engineSize) lines.push(`Engine: ${vehicle.engineSize}`);
    if (vehicle.engineType) lines.push(`Engine Type: ${vehicle.engineType}`);
    if (vehicle.transmission) lines.push(`Transmission: ${vehicle.transmission}`);
    if (vehicle.driveType) lines.push(`Drive Type: ${vehicle.driveType}`);
    if (vehicle.vin) lines.push(`VIN: ${vehicle.vin}`);
    if (vehicle.damageIssues) lines.push(`Notes: ${vehicle.damageIssues}`);
    return lines.join("\n");
  }

  const [activeAction, setActiveAction] = useState<null | "list" | "draft">(null);

  async function handleListNow() {
    const missing: Record<string, boolean> = {};
    if (!title.trim()) missing.title = true;
    if (!customDescription.trim()) missing.description = true;
    if (!price.trim()) missing.price = true;
    if (!partManufacturer.trim()) missing.partManufacturer = true;
    if (!mpn.trim()) missing.mpn = true;
    if (!sku.trim()) missing.sku = true;
    if (!categoryId.trim()) missing.category = true;
    if (!dimL.trim()) missing.dimL = true;
    if (!dimW.trim()) missing.dimW = true;
    if (!dimH.trim()) missing.dimH = true;
    if (!weight.trim()) missing.weight = true;
    if (!shippingPolicyId) missing.shippingPolicy = true;
    if (Object.keys(missing).length > 0) {
      setFieldErrors(missing);
      setShakeTick((n) => n + 1);
      toast({
        title: "Missing required fields",
        description: "Please fill in the highlighted fields to continue.",
        variant: "destructive",
      });
      return;
    }
    setFieldErrors({});
    setActiveAction("list");

    // Upload any data-URL photos to object storage first; eBay requires
    // publicly fetchable HTTPS URLs and will reject inline data URLs.
    let uploadedPhotos: string[];
    try {
      uploadedPhotos = await Promise.all(
        photos.map(async (p) => {
          if (!p.startsWith("data:")) return p;
          const resp = await fetch("/api/storage/upload-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dataUrl: p }),
          });
          if (!resp.ok) {
            const body = await resp.text();
            throw new Error(`Photo upload failed: ${body.slice(0, 200)}`);
          }
          const { url } = await resp.json();
          return url as string;
        })
      );
    } catch (err: any) {
      setActiveAction(null);
      toast({
        title: "Couldn't upload photos",
        description: String(err?.message ?? err).slice(0, 300),
        variant: "destructive",
      });
      return;
    }
    // The main image eBay shows is always the FIRST photo in the order.
    const primaryUploaded = uploadedPhotos[0] ?? null;
    setPhotos(uploadedPhotos);
    // In edit mode, preserve existing vehicleId & description; otherwise build from current vehicle.
    const effectiveVehicleId = isEditMode
      ? (existingListing?.vehicleId ?? null)
      : (vehicleId ?? null);
    const effectiveDescription = isEditMode
      ? (existingListing?.description ?? "")
      : buildVehicleDescription();
    const payload = {
      vehicleId: effectiveVehicleId,
      title,
      customDescription,
      description: effectiveDescription,
      price: price ? parseFloat(price) : null,
      sku: sku || null,
      partManufacturer: partManufacturer || null,
      mpn: mpn || null,
      categoryId: categoryId || null,
      categoryName: categoryName || null,
      packageLengthIn: dimL ? parseFloat(dimL) : null,
      packageWidthIn:  dimW ? parseFloat(dimW) : null,
      packageHeightIn: dimH ? parseFloat(dimH) : null,
      packageWeightLbs: weight ? parseFloat(weight) : null,
      shippingPolicyId: shippingPolicyId || null,
      shippingPolicyName: shippingPolicyName || null,
      returnPolicyId: returnPolicyId || null,
      returnPolicyName: returnPolicyName || null,
      paymentPolicyId: paymentPolicyId || null,
      paymentPolicyName: paymentPolicyName || null,
      imageUrls: uploadedPhotos,
      primaryImageUrl: primaryUploaded,
    };
    try {
      if (isEditMode && listingId) {
        await updateListing.mutateAsync({ id: listingId, data: payload as any });
        if (isDraftEdit) {
          // Publish the saved draft to eBay, mirroring the new-listing flow.
          const submitted = await submitListing.mutateAsync({ id: listingId });
          queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
          if ((submitted as any)?.status === "success") {
            setLocation("/listing-success");
          } else {
            const reason = (submitted as any)?.ebayError ?? "Unknown error from eBay.";
            toast({
              title: "eBay rejected this listing",
              description: String(reason).slice(0, 400),
              variant: "destructive",
              action: (
                <ToastAction altText="View failed listings" onClick={() => setLocation("/active-listings?tab=failed")}>
                  View
                </ToastAction>
              ),
            });
          }
        } else {
          queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
          toast({ title: "Listing updated", description: "Your changes have been saved." });
          setLocation("/active-listings");
        }
      } else {
        const listing = await createListing.mutateAsync({ data: payload });
        const submitted = await submitListing.mutateAsync({ id: listing.id });
        queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
        if (DRAFT_KEY) { try { localStorage.removeItem(DRAFT_KEY); } catch {} }
        if ((submitted as any)?.status === "success") {
          setLocation("/listing-success");
        } else {
          const reason = (submitted as any)?.ebayError ?? "Unknown error from eBay.";
          toast({
            title: "eBay rejected this listing",
            description: String(reason).slice(0, 400),
            variant: "destructive",
            action: (
              <ToastAction altText="View failed listings" onClick={() => setLocation("/active-listings?tab=failed")}>
                View
              </ToastAction>
            ),
          });
        }
      }
    } catch (err: any) {
      const serverMsg = err?.data?.error ?? err?.data?.message ?? err?.message ?? "Unknown error";
      toast({
        title: isEditMode ? "Failed to update listing" : "Failed to create listing",
        description: String(serverMsg).slice(0, 300),
        variant: "destructive",
      });
    } finally {
      setActiveAction(null);
    }
  }

  async function handleSaveDraft() {
    setActiveAction("draft");
    const effectiveVehicleId = isEditMode
      ? ((existingListing as any)?.vehicleId ?? null)
      : (vehicleId ?? null);
    const effectiveDescription = isEditMode
      ? ((existingListing as any)?.description ?? "")
      : buildVehicleDescription();
    const payload = {
      vehicleId: effectiveVehicleId,
      title: title || "Untitled Draft",
      customDescription,
      description: effectiveDescription,
      price: price ? parseFloat(price) : null,
      sku: sku || null,
      partManufacturer: partManufacturer || null,
      mpn: mpn || null,
      categoryId: categoryId || null,
      categoryName: categoryName || null,
      packageLengthIn: dimL ? parseFloat(dimL) : null,
      packageWidthIn: dimW ? parseFloat(dimW) : null,
      packageHeightIn: dimH ? parseFloat(dimH) : null,
      packageWeightLbs: weight ? parseFloat(weight) : null,
      shippingPolicyId: shippingPolicyId || null,
      shippingPolicyName: shippingPolicyName || null,
      returnPolicyId: returnPolicyId || null,
      returnPolicyName: returnPolicyName || null,
      paymentPolicyId: paymentPolicyId || null,
      paymentPolicyName: paymentPolicyName || null,
      imageUrls: photos,
      primaryImageUrl: photos[0] ?? null,
    };
    try {
      if (isEditMode && listingId) {
        await updateListing.mutateAsync({ id: listingId, data: payload as any });
      } else {
        await createListing.mutateAsync({ data: payload });
      }
      queryClient.invalidateQueries({ queryKey: getListListingsQueryKey() });
      if (DRAFT_KEY) { try { localStorage.removeItem(DRAFT_KEY); } catch {} }
      toast({
        title: "Draft saved",
        description: "Find it in Listings under the Draft tab.",
        action: (
          <ToastAction altText="View drafts" onClick={() => setLocation("/active-listings")}>
            View Drafts
          </ToastAction>
        ),
      });
    } catch (err: any) {
      const serverMsg = err?.data?.error ?? err?.data?.message ?? err?.message ?? "Unknown error";
      toast({
        title: "Failed to save draft",
        description: String(serverMsg).slice(0, 300),
        variant: "destructive",
      });
    } finally {
      setActiveAction(null);
    }
  }

  const isDraftSaving = activeAction === "draft";
  const isListing = activeAction === "list";
  const isPending = createListing.isPending || submitListing.isPending || updateListing.isPending;
  // A draft opened in edit mode can be published to eBay (save + submit),
  // unlike a live/failed/ended listing edit which only saves changes.
  const isDraftEdit = isEditMode && (existingListing as any)?.status === "draft";

  // ── Autosave draft (new listings only) ───────────────────────────────────
  const DRAFT_KEY = isEditMode ? null : `alp:draft:${vehicleId ?? "new"}`;
  const [draftSaved, setDraftSaved] = useState(false);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore draft on mount (new listing only, before data loads)
  useEffect(() => {
    if (isEditMode || !DRAFT_KEY) return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.title)              setTitle(d.title);
      if (d.customDescription)  setCustomDescription(d.customDescription);
      if (d.price)              setPrice(d.price);
      if (d.partManufacturer)   setPartManufacturer(d.partManufacturer);
      if (d.mpn)                setMpn(d.mpn);
      if (d.sku)                setSku(d.sku);
      if (d.dimL)               setDimL(d.dimL);
      if (d.dimW)               setDimW(d.dimW);
      if (d.dimH)               setDimH(d.dimH);
      if (d.weight)             setWeight(d.weight);
    } catch {}
  }, []);

  // Debounced save whenever any field changes
  const saveDraft = useCallback(() => {
    if (!DRAFT_KEY) return;
    if (draftTimerRef.current) clearTimeout(draftTimerRef.current);
    draftTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({
          title, customDescription, price, partManufacturer, mpn, sku, dimL, dimW, dimH, weight,
        }));
        setDraftSaved(true);
        setTimeout(() => setDraftSaved(false), 2500);
      } catch {}
    }, 1400);
  }, [DRAFT_KEY, title, customDescription, price, partManufacturer, mpn, sku, dimL, dimW, dimH, weight]);

  useEffect(() => { saveDraft(); }, [title, customDescription, price, partManufacturer, mpn, sku, dimL, dimW, dimH, weight]);

  return (
    <div className="min-h-screen bg-background fade-in flex flex-col">
      {/* Submitting overlay */}
      {isListing && (
        <div className="fixed inset-0 z-[100] bg-black/30 backdrop-blur-[1px] flex items-center justify-center" data-testid="overlay-listing">
          <div className="bg-card/95 rounded-2xl shadow-2xl px-8 py-6 flex flex-col items-center gap-3 border">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-base font-medium">{isEditMode && !isDraftEdit ? "Saving changes…" : "Submitting to eBay…"}</p>
            <p className="text-xs text-muted-foreground">This can take a few seconds.</p>
          </div>
        </div>
      )}
      {/* Top bar */}
      <header className="glass-panel sticky top-0 z-50 px-3 sm:px-6 py-3 border-b">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-3 min-w-0">
            <button
              data-testid="btn-back"
              onClick={() => {
                if (vehicle?.make && vehicle?.model) {
                  setLocation(`/begin-listing?step=year&make=${encodeURIComponent(vehicle.make)}&model=${encodeURIComponent(vehicle.model)}`);
                } else {
                  setLocation("/begin-listing");
                }
              }}
              className="flex items-center gap-2 p-2 rounded-xl hover:bg-muted transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-sm font-medium hidden sm:inline">Back</span>
            </button>
            <button onClick={() => setLocation("/dashboard")} className="p-2 rounded-xl hover:bg-muted transition-colors hidden sm:inline-flex" title="Home">
              <House className="w-5 h-5" />
            </button>
          </div>
          <div className="text-center min-w-0 flex-1 px-1">
            <p className="text-[10px] sm:text-xs text-muted-foreground uppercase tracking-widest">{isEditMode ? "Edit Listing" : "Create Listing"}</p>
            {vehicle && <p className="text-xs sm:text-sm font-medium truncate">{vehicle.year} {vehicle.make} {vehicle.model}</p>}
            {!isEditMode && (
              <p
                className={`text-[10px] mt-0.5 transition-opacity ${draftSaved ? "text-muted-foreground/70 animate-pulse opacity-100" : "opacity-0"}`}
                aria-hidden={!draftSaved}
              >
                Draft saved
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {(!isEditMode || isDraftEdit) && (
              <Button
                data-testid="btn-save-draft"
                variant="outline"
                onClick={handleSaveDraft}
                disabled={isPending}
                className="rounded-xl font-semibold px-3 sm:px-4 text-xs sm:text-sm"
              >
                {isDraftSaving ? "Saving…" : "Save Draft"}
              </Button>
            )}
            <Button
              data-testid="btn-list-now"
              onClick={handleListNow}
              disabled={isPending}
              className="rounded-xl font-semibold px-3 sm:px-6 text-xs sm:text-sm"
            >
              {isListing
                ? (isEditMode && !isDraftEdit ? "Saving..." : "Submitting...")
                : (isEditMode && !isDraftEdit ? "Save" : "List Now")}
            </Button>
          </div>
        </div>
      </header>

      <div
        ref={splitContainerRef}
        className="flex-1 flex flex-col lg:flex-row w-full px-3 sm:px-6 lg:px-8 relative"
      >
        {/* LEFT: Photo Panel */}
        <div
          className="w-full lg:flex-shrink-0 lg:border-r flex flex-col lg:sticky lg:top-[65px] lg:h-[calc(100vh-65px)] lg:overflow-y-auto border-b lg:border-b-0 relative lg:!w-[var(--panel-w)] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          style={
            {
              "--panel-w": panelWidth ? `${panelWidth}px` : "min(796px, 55%)",
            } as React.CSSProperties
          }
        >
          {/* Drag handle (desktop only) */}
          <div
            onMouseDown={startDrag}
            onTouchStart={startDrag}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize photo panel"
            className="hidden lg:block absolute top-0 right-0 h-full w-2 -mr-1 cursor-col-resize group z-10"
            data-testid="divider-listing-panel"
          >
            <div className="absolute inset-y-0 right-1 w-px bg-border group-hover:bg-primary/60 group-active:bg-primary transition-colors" />
            <div className="absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/2 w-1.5 h-12 rounded-full bg-border/0 group-hover:bg-primary/40 group-active:bg-primary transition-colors" />
          </div>
          <div className="p-3 sm:p-6 space-y-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Photos</h2>

            {/* Top editor toolbar — wraps to multiple rows when too narrow; Delete pushed to right */}
            {(() => {
              const hasPhoto = photos.length > 0;
              const btnBase = "flex flex-col items-center justify-start gap-1 w-[64px] shrink-0 py-2 px-1 rounded-xl transition-colors text-[10px] font-medium leading-tight text-center break-words";
              const btnActive = hasPhoto
                ? "hover:bg-muted text-foreground cursor-pointer"
                : "text-muted-foreground cursor-not-allowed opacity-40";
              const deleteCls = hasPhoto
                ? "hover:bg-destructive/10 text-destructive cursor-pointer"
                : "text-muted-foreground cursor-not-allowed opacity-40";
              return (
                <div className="flex flex-wrap gap-1 items-start">
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => setCropModalOpen(true)}>
                    <Crop className="w-4 h-4" />
                    <span>Crop</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => rotatePhoto(-90)}>
                    <RotateCcw className="w-4 h-4" />
                    <span>Rotate L</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => rotatePhoto(90)}>
                    <RotateCw className="w-4 h-4" />
                    <span>Rotate R</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => adjustFilter("brightness", 10)}>
                    <div className="flex items-center gap-0.5"><Sun className="w-3.5 h-3.5" /><Plus className="w-2.5 h-2.5" /></div>
                    <span>Bright +</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => adjustFilter("brightness", -10)}>
                    <div className="flex items-center gap-0.5"><Sun className="w-3.5 h-3.5" /><Minus className="w-2.5 h-2.5" /></div>
                    <span>Bright –</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => adjustFilter("contrast", 10)}>
                    <div className="flex items-center gap-0.5"><SlidersHorizontal className="w-3.5 h-3.5" /><Plus className="w-2.5 h-2.5" /></div>
                    <span>Contrast +</span>
                  </button>
                  <button className={`${btnBase} ${btnActive}`} disabled={!hasPhoto} onClick={() => adjustFilter("contrast", -10)}>
                    <div className="flex items-center gap-0.5"><SlidersHorizontal className="w-3.5 h-3.5" /><Minus className="w-2.5 h-2.5" /></div>
                    <span>Contrast –</span>
                  </button>
                  <button
                    className={`${btnBase} ${deleteCls} ml-auto`}
                    disabled={!hasPhoto}
                    onClick={() => removePhoto(primaryPhoto)}
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                </div>
              );
            })()}

            {/* hidden capture canvas — never shown */}
            <canvas ref={captureCanvasRef} className="hidden" />

            {/* 4:3 main viewer */}
            <div className="relative bg-zinc-200 dark:bg-zinc-800 rounded-2xl overflow-hidden w-full aspect-[4/3]">
              {/* Live camera feed */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-contain ${cameraActive ? "block" : "hidden"}`}
              />

              {/* Error / setup help panel */}
              {cameraError && !cameraActive && (
                <div className="absolute inset-0 overflow-y-auto flex flex-col gap-3 px-5 py-4 text-sm">
                  <div className="flex items-start gap-2 text-destructive">
                    <Camera className="w-4 h-4 mt-0.5 shrink-0" />
                    <p className="text-xs leading-relaxed">{cameraError}</p>
                  </div>

                  {showCameraHelp && (
                    <div className="space-y-3 text-xs text-foreground/80">
                      {/* Detected devices */}
                      <div className="rounded-lg bg-black/10 dark:bg-white/10 px-3 py-2 space-y-1">
                        <p className="font-semibold text-foreground">
                          {cameraDevices.length === 0
                            ? "No cameras detected by the browser"
                            : `${cameraDevices.length} camera${cameraDevices.length > 1 ? "s" : ""} detected:`}
                        </p>
                        {cameraDevices.map((d, i) => (
                          <p key={d.deviceId} className="pl-2 text-muted-foreground truncate">
                            • {d.label || `Camera ${i + 1} (no label yet)`}
                          </p>
                        ))}
                      </div>

                      {/* Canon-specific help */}
                      <div className="rounded-lg border border-amber-400/40 bg-amber-50/60 dark:bg-amber-900/20 px-3 py-2.5 space-y-1.5">
                        <p className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          Canon over USB requires a driver
                        </p>
                        <p className="text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                          Canon DSLRs connected by USB mini don't show up as a webcam automatically — browsers can only see cameras the OS presents as a video device.
                        </p>
                        <p className="font-medium text-amber-900 dark:text-amber-200">Install one of these:</p>
                        <ul className="pl-3 space-y-1 text-amber-900/90 dark:text-amber-200/90">
                          <li>• <strong>Canon EOS Webcam Utility</strong> — free from canon.com, makes your camera appear as a webcam. Restart your browser after installing.</li>
                          <li>• <strong>OBS Studio</strong> (free) → add your camera as a source → start Virtual Camera → select "OBS Virtual Camera" here.</li>
                        </ul>
                      </div>

                      {/* Watch Folder alternative */}
                      <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 space-y-1">
                        <p className="font-semibold text-foreground flex items-center gap-1.5">
                          <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                          Easier alternative: Watch Folder
                        </p>
                        <p className="leading-relaxed text-muted-foreground">
                          In Canon's <strong>EOS Utility</strong>, enable tethered shooting and set it to save to a folder on your PC. Click <strong>Watch Folder</strong> below to point Auto Listing Pro at that folder — each shot appears automatically, no driver needed.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Rescan + retry row */}
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const cams = await loadCameraDevices();
                        if (cams && cams.length > 0) {
                          startCamera(cams[0].deviceId);
                        } else {
                          setShowCameraHelp(true);
                        }
                      }}
                      className="flex items-center gap-1.5 text-xs text-primary font-medium hover:opacity-80 transition-opacity"
                    >
                      {cameraScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      Rescan &amp; retry
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCameraError(""); setShowCameraHelp(false); }}
                      className="text-xs text-muted-foreground hover:opacity-80 transition-opacity"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}

              {/* Normal photo viewer when camera is off */}
              {!cameraActive && !cameraError && (
                photos.length > 0 ? (
                  <img
                    src={photos[primaryPhoto]}
                    className="w-full h-full object-contain"
                    style={{ filter: getFilterStyle(primaryPhoto) }}
                    alt="Selected photo"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4">
                    <Camera className="w-10 h-10 text-muted-foreground" />
                    <p className="text-xs text-muted-foreground text-center">Take a photo or upload images</p>
                  </div>
                )
              )}

              {/* Camera active overlays */}
              {cameraActive && (
                <>
                  {/* REC indicator */}
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 rounded-md px-2 py-1 pointer-events-none">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-[10px] text-white font-semibold tracking-wider">LIVE</span>
                  </div>

                  {/* Camera selector (only when multiple cameras) */}
                  {cameraDevices.length > 1 && (
                    <div className="absolute top-2 right-2">
                      <select
                        className="text-[10px] bg-black/60 text-white rounded-md px-1.5 py-1 border-0 outline-none max-w-[140px] truncate cursor-pointer"
                        value={selectedCameraId}
                        onChange={(e) => {
                          setSelectedCameraId(e.target.value);
                          startCamera(e.target.value);
                        }}
                      >
                        {cameraDevices.map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `Camera ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Snap button */}
                  <button
                    type="button"
                    data-testid="btn-snap-photo"
                    onClick={captureFromCamera}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white text-black font-semibold text-sm px-5 py-2 rounded-full shadow-lg hover:bg-zinc-100 active:scale-95 transition-all"
                    title="Snap photo"
                  >
                    <CircleDot className="w-4 h-4 text-red-500" />
                    Snap
                  </button>

                  {/* Stop camera */}
                  <button
                    type="button"
                    data-testid="btn-stop-camera"
                    onClick={stopCamera}
                    className="absolute bottom-3 right-2 p-1.5 rounded-lg bg-black/50 hover:bg-black/70 transition-colors"
                    title="Stop camera"
                  >
                    <X className="w-4 h-4 text-white" />
                  </button>
                </>
              )}

              {/* Camera toggle button (shown when camera is off) */}
              {!cameraActive && (
                <button
                  type="button"
                  data-testid="btn-start-camera"
                  onClick={() => startCamera(selectedCameraId || undefined)}
                  className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/50 hover:bg-black/70 transition-colors"
                  title="Start live camera"
                >
                  <Camera className="w-4 h-4 text-white" />
                </button>
              )}
            </div>

            {/* Photo counter + upload row */}
            {(() => {
              const min = profile?.minPhotosRequired ?? 1;
              const count = photos.length;
              const remaining = Math.max(0, min - count);
              const metMinimum = count >= min;
              return (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-sm font-semibold tabular-nums flex-shrink-0 ${metMinimum ? "text-green-600" : "text-destructive"}`}>
                      {count}/{min}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">
                      {metMinimum ? "Photos ✓" : `Photos · ${remaining} more required`}
                    </span>
                    {count > 0 && (
                      <button
                        type="button"
                        onClick={clearAllPhotos}
                        data-testid="btn-clear-all-photos"
                        className="ml-2 inline-flex items-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-destructive transition-colors"
                        title="Remove all photos"
                      >
                        <X className="w-3 h-3" />
                        Clear all
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    {watchingFolder ? (
                      <button
                        onClick={stopWatchFolder}
                        className="flex items-center gap-1.5 text-xs font-medium text-green-600 hover:text-destructive transition-colors"
                        title={`Watching: ${watchFolderName}`}
                      >
                        <CircleDot className="w-3.5 h-3.5 animate-pulse" />
                        <span className="max-w-[120px] truncate">{watchFolderName}</span>
                        · Stop
                      </button>
                    ) : (
                      <button
                        onClick={startWatchFolder}
                        className="flex items-center gap-1.5 text-xs text-primary font-medium hover:opacity-80 transition-opacity"
                        title="Watch a folder — new photos auto-import when taken"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Watch Folder
                      </button>
                    )}
                    <label
                      data-testid="btn-upload-photo"
                      className="flex items-center gap-1.5 text-xs text-primary font-medium cursor-pointer hover:opacity-80 transition-opacity"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                      <input type="file" accept="image/*" multiple className="hidden" onChange={handleFileUpload} />
                    </label>
                  </div>
                </div>
              );
            })()}

            {/* Thumbnail strip — fixed-size thumbs that wrap to more rows when narrow */}
            {photos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {photos.slice(0, 24).map((photo, idx) => (
                  <div
                    key={idx}
                    draggable
                    onDragStart={(e) => {
                      setDraggedPhotoIdx(idx);
                      e.dataTransfer.effectAllowed = "move";
                      try { e.dataTransfer.setData("text/plain", String(idx)); } catch {}
                    }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = draggedPhotoIdx ?? Number(e.dataTransfer.getData("text/plain"));
                      if (Number.isFinite(from)) reorderPhoto(from, idx);
                      setDraggedPhotoIdx(null);
                    }}
                    onDragEnd={() => setDraggedPhotoIdx(null)}
                    className={`relative group w-[72px] h-[72px] flex-shrink-0 cursor-grab active:cursor-grabbing transition-opacity ${draggedPhotoIdx === idx ? "opacity-40" : ""}`}
                  >
                    <img
                      src={photo}
                      className={`w-full h-full object-contain bg-zinc-200 dark:bg-zinc-800 rounded-lg transition-all ${
                        primaryPhoto === idx ? "ring-2 ring-primary ring-offset-1" : "hover:opacity-80"
                      }`}
                      style={{ filter: getFilterStyle(idx) }}
                      onClick={() => setPrimaryPhoto(idx)}
                      data-testid={`photo-thumb-${idx}`}
                      draggable={false}
                    />
                    {idx === 0 && (
                      <span className="absolute top-0.5 left-0.5 flex items-center gap-0.5 rounded-md bg-primary/90 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-primary-foreground shadow-sm">
                        <Star className="w-2 h-2 fill-current" />
                        Main
                      </span>
                    )}
                    {/* Reorder controls — visible on hover (desktop) and always on touch */}
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/60 rounded-b-lg opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => { e.stopPropagation(); movePhoto(idx, -1); }}
                        data-testid={`photo-thumb-${idx}-left`}
                        className="flex-1 flex items-center justify-center py-0.5 text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10"
                        title="Move left"
                      >
                        <ChevronLeft className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === photos.length - 1}
                        onClick={(e) => { e.stopPropagation(); movePhoto(idx, 1); }}
                        data-testid={`photo-thumb-${idx}-right`}
                        className="flex-1 flex items-center justify-center py-0.5 text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10"
                        title="Move right"
                      >
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Crop Modal */}
        <Dialog open={cropModalOpen} onOpenChange={setCropModalOpen}>
          <DialogContent className="rounded-2xl max-w-3xl">
            <DialogHeader>
              <DialogTitle>Crop Photo</DialogTitle>
            </DialogHeader>

            {/* Ratio buttons */}
            <div className="flex gap-2 flex-wrap">
              {["free", "1:1", "4:3", "3:2", "16:9"].map((r) => (
                <button
                  key={r}
                  onClick={() => setCropRatio(r)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-colors ${
                    cropRatio === r
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border hover:border-muted-foreground"
                  }`}
                >
                  {r === "free" ? "Free" : r}
                </button>
              ))}
            </div>

            {/* Interactive crop area */}
            {photos[primaryPhoto] && (
              <div
                className="relative overflow-hidden bg-black rounded-xl select-none mx-auto"
                style={{
                  width: 600,
                  height: 450,
                  cursor: activeHandle === "move" ? "grabbing" : "crosshair",
                }}
                onMouseMove={handleCropMouseMove}
                onMouseUp={handleCropMouseUp}
                onMouseLeave={handleCropMouseUp}
              >
                {/* The image */}
                <img
                  src={photos[primaryPhoto]}
                  style={{
                    position: "absolute",
                    left: imgDisplayRect.x,
                    top: imgDisplayRect.y,
                    width: imgDisplayRect.w,
                    height: imgDisplayRect.h,
                    objectFit: "fill",
                    userSelect: "none",
                    pointerEvents: "none",
                    filter: getFilterStyle(primaryPhoto),
                  }}
                  draggable={false}
                  alt="Crop preview"
                />

                {/* Crop overlay box */}
                {(() => {
                  const dispX = imgDisplayRect.x + cropBox.x * imgDisplayRect.w;
                  const dispY = imgDisplayRect.y + cropBox.y * imgDisplayRect.h;
                  const dispW = cropBox.w * imgDisplayRect.w;
                  const dispH = cropBox.h * imgDisplayRect.h;

                  const handles = [
                    { id: "nw", style: { top: -6, left: -6, cursor: "nw-resize" } },
                    { id: "n",  style: { top: -6, left: "50%", transform: "translateX(-50%)", cursor: "n-resize" } },
                    { id: "ne", style: { top: -6, right: -6, cursor: "ne-resize" } },
                    { id: "e",  style: { top: "50%", right: -6, transform: "translateY(-50%)", cursor: "e-resize" } },
                    { id: "se", style: { bottom: -6, right: -6, cursor: "se-resize" } },
                    { id: "s",  style: { bottom: -6, left: "50%", transform: "translateX(-50%)", cursor: "s-resize" } },
                    { id: "sw", style: { bottom: -6, left: -6, cursor: "sw-resize" } },
                    { id: "w",  style: { top: "50%", left: -6, transform: "translateY(-50%)", cursor: "w-resize" } },
                  ];

                  return (
                    <div
                      style={{
                        position: "absolute",
                        left: dispX,
                        top: dispY,
                        width: dispW,
                        height: dispH,
                        boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)",
                        border: "1.5px solid white",
                        cursor: "move",
                      }}
                      onMouseDown={(e) => handleCropMouseDown(e, "move")}
                    >
                      {/* Rule-of-thirds grid */}
                      <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
                        <div style={{ position: "absolute", left: "33.33%", top: 0, bottom: 0, width: 1, background: "rgba(255,255,255,0.45)" }} />
                        <div style={{ position: "absolute", left: "66.67%", top: 0, bottom: 0, width: 1, background: "rgba(255,255,255,0.45)" }} />
                        <div style={{ position: "absolute", top: "33.33%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.45)" }} />
                        <div style={{ position: "absolute", top: "66.67%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.45)" }} />
                        {/* Corner brackets for style */}
                        {[
                          { top: 0, left: 0, borderTop: "2px solid white", borderLeft: "2px solid white", borderRadius: "2px 0 0 0" },
                          { top: 0, right: 0, borderTop: "2px solid white", borderRight: "2px solid white", borderRadius: "0 2px 0 0" },
                          { bottom: 0, left: 0, borderBottom: "2px solid white", borderLeft: "2px solid white", borderRadius: "0 0 0 2px" },
                          { bottom: 0, right: 0, borderBottom: "2px solid white", borderRight: "2px solid white", borderRadius: "0 0 2px 0" },
                        ].map((s, i) => (
                          <div key={i} style={{ position: "absolute", width: 16, height: 16, ...s }} />
                        ))}
                      </div>

                      {/* Resize handles */}
                      {handles.map((h) => (
                        <div
                          key={h.id}
                          style={{
                            position: "absolute",
                            width: 10,
                            height: 10,
                            background: "white",
                            border: "1px solid rgba(0,0,0,0.35)",
                            borderRadius: 2,
                            ...h.style,
                          }}
                          onMouseDown={(e) => { e.stopPropagation(); handleCropMouseDown(e, h.id); }}
                        />
                      ))}
                    </div>
                  );
                })()}
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setCropModalOpen(false)} className="rounded-xl">Cancel</Button>
              <Button onClick={applyCropToPhoto} className="rounded-xl">Save Crop</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* RIGHT: Listing Fields */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-5 overflow-y-auto text-lg">
          {/* Title */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-lg font-semibold">Listing Title</Label>
              <span className={`text-xs font-medium tabular-nums ${
                title.length > 80 ? "text-destructive" : title.length > 65 ? "text-yellow-600" : "text-muted-foreground/60"
              }`}>
                {title.length}/80
              </span>
            </div>
            <div className="flex gap-2">
              <Input
                data-testid="input-title"
                placeholder='Type a part (e.g. "fuel tank") then tap AI...'
                className={`rounded-xl text-lg h-12 flex-1 ${fieldCls("title")}`}
                value={title}
                onChange={(e) => { setTitle(e.target.value); clearFieldError("title"); }}
                maxLength={80}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-12 rounded-xl px-3 shrink-0"
                disabled={!title.trim() || !vehicle || aiTitleLoading}
                data-testid="btn-ai-generate-title"
                onClick={async () => {
                  if (!vehicle) return;
                  const keyword = title.trim();
                  setAiTitleLoading(true);
                  try {
                    const res = await generateListingTitle({ vehicleId: vehicle.id, partKeyword: keyword });
                    if (res?.title) {
                      setTitle(res.title);
                      clearFieldError("title");
                    } else {
                      toast({ title: "AI couldn't generate a title", description: "Please try again.", variant: "destructive" });
                    }
                  } catch (err: any) {
                    const status = err?.status ?? err?.response?.status;
                    const desc = status === 503
                      ? "AI service isn't configured yet."
                      : status === 404
                        ? "Vehicle not found."
                        : "Please try again.";
                    toast({ title: "AI generation failed", description: desc, variant: "destructive" });
                  } finally {
                    setAiTitleLoading(false);
                  }
                }}
              >
                {aiTitleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Sparkles className="w-4 h-4 mr-1" />AI</>}
              </Button>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="text-lg font-semibold">Description</Label>
            <Textarea
              data-testid="textarea-custom-description"
              placeholder="Add your custom description here..."
              className={`resize-none rounded-xl min-h-[110px] text-lg ${fieldCls("description")}`}
              value={customDescription}
              onChange={(e) => { setCustomDescription(e.target.value); clearFieldError("description"); }}
            />
            {vehicle && (
              <div className="bg-muted/40 rounded-xl text-base text-muted-foreground border overflow-hidden">
                <button
                  type="button"
                  onClick={() => setVehicleDetailsOpen((v) => !v)}
                  aria-expanded={vehicleDetailsOpen}
                  className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-muted/60 transition-colors"
                  data-testid="btn-toggle-vehicle-details"
                >
                  <span className="text-base font-semibold text-foreground uppercase tracking-widest">
                    Vehicle Details — Auto-populated
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-muted-foreground transition-transform ${vehicleDetailsOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {vehicleDetailsOpen && (
                  <div className="px-5 pb-5 whitespace-pre-line border-t pt-4">
                    {buildVehicleDescription()}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Price · Part Manufacturer · MPN · SKU */}
          <div className="space-y-2">
            <p className="text-base font-semibold text-muted-foreground uppercase tracking-widest">Pricing & Part Info</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-lg font-semibold">Price (USD)</Label>
                <Input
                  data-testid="input-price"
                  type="number"
                  placeholder="0.00"
                  className={`rounded-xl h-12 text-lg ${fieldCls("price")}`}
                  value={price}
                  onChange={(e) => { setPrice(e.target.value); clearFieldError("price"); }}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-lg font-semibold">Manufacturer</Label>
                <Input
                  data-testid="input-part-manufacturer"
                  placeholder="OEM"
                  className={`rounded-xl h-12 text-lg ${fieldCls("partManufacturer")}`}
                  value={partManufacturer}
                  onChange={(e) => { setPartManufacturer(e.target.value); clearFieldError("partManufacturer"); }}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-lg font-semibold">MPN</Label>
                <Input
                  data-testid="input-mpn"
                  placeholder="12345"
                  className={`rounded-xl h-12 text-lg ${fieldCls("mpn")}`}
                  value={mpn}
                  onChange={(e) => { setMpn(e.target.value); clearFieldError("mpn"); }}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-lg font-semibold">SKU</Label>
                <Input
                  data-testid="input-sku"
                  placeholder="SKU-001"
                  className={`rounded-xl h-12 text-lg ${fieldCls("sku")}`}
                  value={sku}
                  onChange={(e) => { skuTouchedRef.current = true; setSku(e.target.value); clearFieldError("sku"); }}
                />
              </div>
            </div>
          </div>

          {/* Category picker dialog */}
          <Dialog open={categoryPickerOpen} onOpenChange={setCategoryPickerOpen}>
            <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
              <DialogHeader>
                <DialogTitle>Pick eBay category</DialogTitle>
              </DialogHeader>
              <Input
                placeholder="Search by part name (e.g. fuel tank, headlight)…"
                className="rounded-xl"
                value={categorySearch}
                onChange={(e) => setCategorySearch(e.target.value)}
                data-testid="input-category-search"
              />
              <div className="flex-1 overflow-y-auto space-y-1.5 -mx-2 px-2">
                {categoryLoading ? (
                  <p className="text-sm text-muted-foreground py-6 text-center flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> Searching…
                  </p>
                ) : categorySuggestions.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">
                    No matches. Try a different keyword.
                  </p>
                ) : (
                  categorySuggestions.map((s, idx) => (
                    <button
                      key={`${s.categoryId}-${idx}`}
                      type="button"
                      onClick={() => {
                        setCategoryId(s.categoryId);
                        setCategoryName(s.categoryName);
                        setCategoryPickerOpen(false);
                        setCategorySearch("");
                      }}
                      className={`w-full text-left p-3 rounded-xl border hover:bg-accent transition-colors ${categoryId === s.categoryId ? "border-primary bg-primary/5" : ""}`}
                      data-testid={`category-option-${s.categoryId}`}
                    >
                      <div className="text-sm font-medium">{s.categoryName}</div>
                      {s.path && <div className="text-xs text-muted-foreground mt-0.5">{s.path}</div>}
                      <div className="text-xs text-muted-foreground/70 mt-0.5">ID: {s.categoryId}</div>
                    </button>
                  ))
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCategoryPickerOpen(false)} className="rounded-xl">Close</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Shipping — Dimensions · Weight · Policy */}
          <div className="space-y-3">
            <p className="text-base font-semibold text-muted-foreground uppercase tracking-widest">Shipping</p>

            {/* Dimensions + Weight — evenly spread row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label className="text-base font-medium text-muted-foreground uppercase tracking-wider">Length</Label>
                <div className="relative">
                  <Input
                    data-testid="input-dim-l"
                    type="number"
                    placeholder="0"
                    className={`rounded-xl h-12 text-lg pr-10 ${fieldCls("dimL")}`}
                    value={dimL}
                    onChange={(e) => { setDimL(e.target.value); clearFieldError("dimL"); }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none">in</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-base font-medium text-muted-foreground uppercase tracking-wider">Width</Label>
                <div className="relative">
                  <Input
                    data-testid="input-dim-w"
                    type="number"
                    placeholder="0"
                    className={`rounded-xl h-12 text-lg pr-10 ${fieldCls("dimW")}`}
                    value={dimW}
                    onChange={(e) => { setDimW(e.target.value); clearFieldError("dimW"); }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none">in</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-base font-medium text-muted-foreground uppercase tracking-wider">Height</Label>
                <div className="relative">
                  <Input
                    data-testid="input-dim-h"
                    type="number"
                    placeholder="0"
                    className={`rounded-xl h-12 text-lg pr-10 ${fieldCls("dimH")}`}
                    value={dimH}
                    onChange={(e) => { setDimH(e.target.value); clearFieldError("dimH"); }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none">in</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-base font-medium text-muted-foreground uppercase tracking-wider">Weight</Label>
                <div className="relative">
                  <Input
                    data-testid="input-weight"
                    type="number"
                    placeholder="0.0"
                    className={`rounded-xl h-12 text-lg pr-10 ${fieldCls("weight")}`}
                    value={weight}
                    onChange={(e) => { setWeight(e.target.value); clearFieldError("weight"); }}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground pointer-events-none">lbs</span>
                </div>
              </div>
            </div>

            {/* Category (left) + Shipping Policy (right) — same row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* eBay Category */}
            <div className="space-y-2">
              <Label className="text-lg font-semibold">eBay Category</Label>
              <div className="space-y-1.5">
                <div className="flex items-stretch gap-2">
                  <Input
                    data-testid="input-category-id"
                    placeholder="Required — Autofill or Browse"
                    className={`rounded-xl h-12 text-lg flex-1 min-w-0 ${fieldCls("category")}`}
                    value={categoryName ? `${categoryName} (${categoryId})` : categoryId}
                    readOnly
                    onClick={() => setCategoryPickerOpen(true)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl h-12 px-4 shrink-0"
                    disabled={categoryAutofillLoading || (!title.trim() && !vehicle)}
                    onClick={async () => {
                      // Bias the search toward eBay Motors by leading with the
                      // vehicle's year/make/model, then the part title.
                      const ymm = [vehicle?.year, vehicle?.make, vehicle?.model]
                        .filter(Boolean)
                        .join(" ");
                      const q = [ymm, title.trim()].filter(Boolean).join(" ").trim();
                      if (!q) return;
                      setCategoryAutofillLoading(true);
                      try {
                        const list = await suggestEbayCategories({ q });
                        const pick = list[0];
                        if (pick) {
                          setCategoryId(pick.categoryId);
                          setCategoryName(pick.categoryName);
                          toast({ title: "Category auto-selected", description: `${pick.categoryName} (${pick.categoryId})` });
                        } else {
                          toast({ title: "No match found", description: "Try Browse to pick manually.", variant: "destructive" });
                        }
                      } catch {
                        toast({ title: "Autofill failed", description: "Please try again or use Browse.", variant: "destructive" });
                      } finally {
                        setCategoryAutofillLoading(false);
                      }
                    }}
                    data-testid="btn-autofill-category"
                  >
                    {categoryAutofillLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Autofill"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl h-12 px-4 shrink-0"
                    onClick={() => setCategoryPickerOpen(true)}
                    data-testid="btn-pick-category"
                  >
                    Browse
                    <ChevronDown className="w-4 h-4 ml-1.5" />
                  </Button>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  {categoryName ? (
                    <span className="text-muted-foreground">
                      Selected: <span className="font-medium text-foreground">{categoryName}</span>
                      {" · "}
                      <button
                        type="button"
                        className="text-primary hover:underline"
                        onClick={() => setCategoryPickerOpen(true)}
                      >
                        Change
                      </button>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Required — use Autofill or Browse to pick an eBay Motors category.</span>
                  )}
                </div>
              </div>
            </div>

            {/* Shipping Policy */}
            <div className="space-y-2">
              <Label className="text-lg font-semibold">Shipping Policy</Label>
              {shippingPolicies && shippingPolicies.length > 0 ? (
                <Select
                  value={shippingPolicyId}
                  onValueChange={(val) => {
                    setShippingPolicyId(val);
                    const policy = shippingPolicies.find((p) => p.policyId === val);
                    if (policy) setShippingPolicyName(policy.policyName);
                    clearFieldError("shippingPolicy");
                  }}
                >
                  <SelectTrigger className={`rounded-xl h-12 text-lg ${fieldCls("shippingPolicy")}`} data-testid="select-shipping-policy">
                    <SelectValue placeholder="Select policy" />
                  </SelectTrigger>
                  <SelectContent>
                    {shippingPolicies.map((p) => (
                      <SelectItem key={p.policyId} value={p.policyId}>{p.policyName}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input disabled placeholder="No policies synced" className="rounded-xl h-12 text-lg" />
              )}
              {!shippingPolicies?.length && (
                <p className="text-base text-muted-foreground">Sync policies in My Account first.</p>
              )}
              {(returnPolicyName || paymentPolicyName) && (
                <div className="rounded-xl border bg-muted/30 px-3 py-2 space-y-1 mt-2">
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Auto-applied with this shipping policy</p>
                  <div className="flex flex-col sm:flex-row sm:gap-4 text-sm">
                    <span><span className="text-muted-foreground">Return:</span> {returnPolicyName || <em className="text-muted-foreground">none</em>}</span>
                    <span><span className="text-muted-foreground">Payment:</span> {paymentPolicyName || <em className="text-muted-foreground">none</em>}</span>
                  </div>
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
