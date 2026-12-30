import { useEffect, useState } from "react";
import { ROUTES } from "@/constants/routes";
import { LEAD_ROLE, VERIFIER_ROLE } from "@/lib/adminLabels";
import { supabase } from "@/lib/supabase";

export interface StaffRole {
  label: string;
  to: string;
}

/**
 * Every role of the signed-in account; one account can have several. This only
 * decides which links to show: each dashboard and the server check their own
 * role again.
 */
export function useStaffRoles(userId: string | undefined): StaffRole[] {
  const [found, setFound] = useState<{ userId: string; roles: StaffRole[] }>();

  useEffect(() => {
    const client = supabase;
    if (!client || !userId) return;
    let active = true;
    void Promise.all([
      client
        .from("admin_users")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle(),
      client
        .from("lab_tech_leads")
        .select("is_active")
        .eq("user_id", userId)
        .maybeSingle(),
      client
        .from("payment_verifiers")
        .select("is_active")
        .eq("user_id", userId)
        .maybeSingle(),
    ]).then(([admin, lead, verifier]) => {
      if (!active) return;
      const roles: StaffRole[] = [];
      if (admin.data)
        roles.push({ label: "Admin", to: ROUTES.ADMIN_DASHBOARD });
      if (lead.data?.is_active)
        roles.push({ label: LEAD_ROLE, to: ROUTES.TASK_ADDER });
      if (verifier.data?.is_active)
        roles.push({ label: VERIFIER_ROLE, to: ROUTES.VERIFIER });
      setFound({ userId, roles });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  return found && found.userId === userId ? found.roles : [];
}
