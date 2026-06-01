import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, X, Monitor, Smartphone } from "lucide-react";
import { useInstallPrompt } from "@/hooks/use-install-prompt";

export function InstallAppButton() {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstallPrompt();
  const [helpKind, setHelpKind] = useState<null | "ios" | "generic">(null);

  if (isStandalone) return null;

  const handleClick = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setHelpKind("ios");
    } else {
      setHelpKind("generic");
    }
  };

  return (
    <>
      <button
        onClick={handleClick}
        data-testid="button-install-app"
        className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 hover:bg-primary/15 active:scale-95 text-primary text-xs font-semibold px-3 py-1.5 transition-all border border-primary/20"
      >
        <Download className="w-3.5 h-3.5" />
        Install App
      </button>

      {helpKind && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-black/50 overflow-y-auto p-4"
          onClick={() => setHelpKind(null)}
        >
          <div
            className="bg-card rounded-2xl border shadow-xl max-w-sm w-full p-6 relative my-8 mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setHelpKind(null)}
              className="absolute top-3 right-3 text-muted-foreground hover:text-foreground"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {helpKind === "ios" ? (
              <>
                <h3 className="text-lg font-semibold tracking-tight mb-2">
                  Install on iPhone
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Add Auto Listing Pro to your home screen for the full app
                  experience.
                </p>
                <ol className="space-y-3 text-sm">
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      Tap the
                      <Share className="w-4 h-4 inline text-primary" />
                      Share button in Safari
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <span>
                      Scroll down and tap{" "}
                      <span className="font-semibold">Add to Home Screen</span>
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <span>
                      Tap <span className="font-semibold">Add</span> in the top
                      right
                    </span>
                  </li>
                </ol>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold tracking-tight mb-2">
                  Install Auto Listing Pro
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Your browser didn't auto-trigger the install prompt. Use one
                  of these quick paths instead:
                </p>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Monitor className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold mb-1">Desktop Chrome / Edge</p>
                      <p className="text-muted-foreground">
                        Look in the <span className="font-semibold">address bar</span>{" "}
                        on the right side for a small install icon (a monitor
                        with a down arrow). Click it → <span className="font-semibold">Install</span>.
                      </p>
                      <p className="text-muted-foreground mt-2">
                        No icon? Open the <span className="font-semibold">⋮ menu</span>{" "}
                        → <span className="font-semibold">Cast, save and share</span>{" "}
                        → <span className="font-semibold">Install page as app</span>.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Smartphone className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold mb-1">Android Chrome</p>
                      <p className="text-muted-foreground">
                        Tap the <span className="font-semibold">⋮ menu</span> →{" "}
                        <span className="font-semibold">Install app</span> or{" "}
                        <span className="font-semibold">Add to Home screen</span>.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Smartphone className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="text-sm">
                      <p className="font-semibold mb-1">iPhone / iPad Safari</p>
                      <p className="text-muted-foreground flex items-center gap-1 flex-wrap">
                        Tap <Share className="w-4 h-4 inline text-primary" />{" "}
                        Share, then{" "}
                        <span className="font-semibold">Add to Home Screen</span>.
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-4 pt-4 border-t leading-relaxed">
                  <span className="font-semibold text-foreground">Why isn't it automatic?</span>{" "}
                  Chrome only fires the auto-prompt once per site, and it
                  remembers if you've dismissed it before. Both manual paths
                  above always work and produce the exact same installed app.
                </p>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
