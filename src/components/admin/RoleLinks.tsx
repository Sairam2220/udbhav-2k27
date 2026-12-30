import { ArrowLeftRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useStaffRoles } from "@/hooks/useStaffRoles";

/** Links to the other dashboards of this account. Nothing if there are none. */
export function RoleLinks({
  userId,
  current,
  className = "",
}: {
  userId: string | undefined;
  /** Label of the role whose page this is. */
  current: string;
  className?: string;
}) {
  const others = useStaffRoles(userId).filter((r) => r.label !== current);
  if (others.length === 0) return null;
  return (
    <nav aria-label="Your other roles" className={className}>
      <p className="mb-1.5 text-xs text-slate-400">Your other roles</p>
      <ul className="space-y-1.5">
        {others.map((role) => (
          <li key={role.to}>
            <Link
              to={role.to}
              className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-emerald-200"
            >
              <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              {role.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
