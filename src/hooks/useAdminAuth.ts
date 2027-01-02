import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export interface AdminAuthState {
  user: User | null;
  isAdmin: boolean;
  loading: boolean;
}

/**
 * Admin authentication via Supabase Auth. Only users listed in the
 * `admin_users` allow-list (enforced by RLS via public.is_admin()) are
 * treated as admins. Admin accounts are created manually by the project
 * owner — public sign-up is disabled.
 */
export function useAdminAuth() {
  const [state, setState] = useState<AdminAuthState>({
    user: null,
    isAdmin: false,
    loading: true,
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setState({ user: null, isAdmin: false, loading: false });
      return;
    }

    let active = true;

    async function resolve(user: User | null) {
      if (!user || !supabase) {
        if (active) setState({ user: null, isAdmin: false, loading: false });
        return;
      }
      const { data, error } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      setState({
        user,
        isAdmin: !error && Boolean(data),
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
      return { error: "Admin service is not configured." };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    // This device only: the default also ends the sign-ins on other devices.
    if (supabase) await supabase.auth.signOut({ scope: "local" });
  }, []);

  return { ...state, signIn, signOut };
}
