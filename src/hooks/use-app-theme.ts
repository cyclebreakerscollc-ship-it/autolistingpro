import { useEffect } from "react";
import { useUser } from "@clerk/react";
import { useGetMyProfile } from "@workspace/api-client-react";
import { applyTheme } from "@/lib/theme";

export function useAppTheme() {
  const { isSignedIn } = useUser();
  const { data: profile } = useGetMyProfile({
    query: { enabled: !!isSignedIn } as any,
  });

  useEffect(() => {
    if (!profile) return;
    applyTheme(profile.theme ?? "ios-blue", !!profile.darkMode);
  }, [profile?.theme, profile?.darkMode]);
}
