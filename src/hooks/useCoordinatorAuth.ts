import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface CoordinatorAuthState {
  user: User | null;
  /** True when the signed-in user is an ACTIVE coordinator (coordinators table). */
  isCoordinator: boolean;
  /** True when the signed-in user is an admin (must not use the coordinator UI). */
  isAdmin: boolean;
  fullName: string | null;
  loading: boolean;
}

/**
 * Coordinator authentication via Supabase Auth. A coordinator is a user listed
 * in the `coordinators` table with is_active = true. Coordinators are created
 * only by admins (no public sign-up). This is a SEPARATE identity namespace from
 * admins: admin accounts are never treated as coordinators.
 */
export function useCoordinatorAuth() {
  const [state, setState] = useState<CoordinatorAuthState>({
    user: null,
    isCoordinator: false,
    isAdmin: false,
    fullName: null,
    loading: true,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setState({
        user: null,
        isCoordinator: false,
        isAdmin: false,
        fullName: null,
        loading: false,
      });
      return;
    }
    let active = true;

    async function resolve(user: User | null) {
      if (!user || !supabase) {
        if (active) {
          setState({
            user: null,
            isCoordinator: false,
            isAdmin: false,
            fullName: null,
            loading: false,
          });
        }
        return;
      }
      const [coordRes, adminRes] = await Promise.all([
        supabase
          .from("coordinators")
          .select("id, full_name, is_active")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      if (!active) return;
      setState({
        user,
        isCoordinator: !coordRes.error && Boolean(coordRes.data?.is_active),
        isAdmin: !adminRes.error && Boolean(adminRes.data),
        fullName: coordRes.data?.full_name ?? null,
        loading: false,
      });
    }

    supabase.auth.getSession().then(({ data }) => {
      resolve(data.session?.user ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      resolve(session?.user ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Coordinator service is not configured." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
  }, []);

  return { ...state, signIn, signOut };
}
