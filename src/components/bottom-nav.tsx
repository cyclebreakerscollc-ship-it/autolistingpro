import { useLocation } from "wouter";
import { LayoutDashboard, Layers, Plus, ClipboardList, Settings } from "lucide-react";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
    match: ["/dashboard"],
  },
  {
    label: "Collection",
    icon: Layers,
    href: "/collection",
    match: ["/collection", "/add-vehicle"],
  },
  {
    label: "List",
    icon: Plus,
    href: "/begin-listing",
    match: ["/begin-listing", "/create-listing", "/listing-success"],
    primary: true,
  },
  {
    label: "Listings",
    icon: ClipboardList,
    href: "/active-listings",
    match: ["/active-listings"],
  },
  {
    label: "Settings",
    icon: Settings,
    href: "/my-account",
    match: ["/my-account"],
  },
];

export default function BottomNav() {
  const [location, setLocation] = useLocation();

  function isActive(item: (typeof NAV_ITEMS)[number]) {
    return item.match.some((m) => location === m || location.startsWith(m + "/"));
  }

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="glass-panel border-t mx-auto flex items-end justify-around px-2 pt-2 pb-2">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;

          if (item.primary) {
            return (
              <button
                key={item.href}
                data-testid={`nav-${item.label.toLowerCase()}`}
                onClick={() => setLocation(item.href)}
                className="flex flex-col items-center gap-1 px-4 py-1 -mt-4"
                aria-label={item.label}
              >
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all active:scale-95 ${
                    active
                      ? "bg-primary shadow-primary/30"
                      : "bg-primary/90 hover:bg-primary shadow-primary/20"
                  }`}
                >
                  <Icon className="w-6 h-6 text-white" strokeWidth={2.5} />
                </div>
                <span
                  className={`text-[10px] font-semibold tracking-wide ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.href}
              data-testid={`nav-${item.label.toLowerCase()}`}
              onClick={() => setLocation(item.href)}
              className="flex flex-col items-center gap-1 px-4 py-1 min-w-[56px] transition-all active:scale-95"
              aria-label={item.label}
            >
              <div className="relative">
                {active && (
                  <span className="absolute -inset-1.5 rounded-xl bg-primary/10 -z-10" />
                )}
                <Icon
                  className={`w-6 h-6 transition-colors ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                  strokeWidth={active ? 2.5 : 2}
                />
              </div>
              <span
                className={`text-[10px] font-semibold tracking-wide transition-colors ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
