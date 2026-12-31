import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

/**
 * Payment Verifier authentication via Supabase Auth: a user listed in
 * `payment_verifiers` with is_active = true. Only an admin
 * adds or removes them. This only decides which page to show; every request is checked
 * again by the server.
 */
export function useVerifierAuth() {
  const [state, setState] = useState<{
    user: User | null;
    isVerifier: boolean;
    loading: boolean;
  }>({ user: null, isVerifier: false, loading: Boolean(supabase) });

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    const resolve = async (user: User | null) => {
      const row = user
        ? await client
            .from("payment_verifiers")
            .select("is_active")
            .eq("user_id", user.id)
            .maybeSingle()
        : null;
      if (active)
        setState({
          user,
          isVerifier: Boolean(row?.data?.is_active),
          loading: false,
        });
    };
    void client.auth
      .getSession()
      .then(({ data }) => resolve(data.session?.user ?? null));
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      // Deferred: a query inside this callback would wait for its own lock.
      window.setTimeout(() => void resolve(session?.user ?? null));
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return "Sign-in is not configured.";
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error?.message ?? null;
  }, []);
  const signOut = useCallback(async () => {
    // This device only: the default also ends the sign-ins on other devices.
    await supabase?.auth.signOut({ scope: "local" });
  }, []);

  return { ...state, signIn, signOut };
}
