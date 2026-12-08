"use client";

import { useAuth } from "@/context/AuthContext";

export function isZulhanAccount(
  user?: { workerId?: string | null; email?: string | null } | null
): boolean {
  if (!user) return false;
  const wid = String(user.workerId || "").toUpperCase();
  const email = String(user.email || "").toLowerCase();
  return wid === "IT-003" || email === "zulhanarif77@gmail.com" || email === "zulhan@toentoen.com";
}

export function usePermission() {
  const { user, isLoading } = useAuth();

  const isCLevel = (): boolean => {
    if (!user) return false;
    if (isZulhanAccount(user)) return true;
    const userRole = (user.role || "").toUpperCase();
    const jobTitleUpper = String((user as { jobTitle?: string | null }).jobTitle || "").trim().toUpperCase();
    return (
      userRole === "C_LEVEL" ||
      userRole === "CMO" ||
      userRole === "COO" ||
      userRole === "CEO" ||
      userRole === "TECHNOLOGY_TEAM_LEADER" ||
      userRole === "TECHNOLOGY TEAM LEADER" ||
      jobTitleUpper === "TECHNOLOGY TEAM LEADER" ||
      userRole === "SUPER_ADMIN" ||
      Boolean(user.permissions?.includes("*"))
    );
  };

  const hasPermission = (requiredPermission: string): boolean => {
    if (!user) return false;
    // Wildcard permissions for executive and administrative roles
    if (isCLevel()) return true;
    if (!user.permissions) return false;
    return user.permissions.includes(requiredPermission);
  };

  const hasRole = (allowedRoles: string[]): boolean => {
    if (!user) return false;
    // Wildcard access for executive and administrative roles
    if (isCLevel()) return true;
    const userRole = (user.role || "").toUpperCase();
    return allowedRoles.some((r) => r.toUpperCase() === userRole);
  };

  const isSupervisor = (): boolean => {
    if (!user) return false;
    if (isCLevel()) return true;
    const userRole = (user.role || "").toUpperCase();
    return (
      hasRole(["ADMIN_SPV", "SALES_SPV"]) ||
      userRole.includes("SUPERVISOR") ||
      userRole.includes("SPV") ||
      userRole.includes("MANAGER")
    );
  };

  return { user, isLoading, hasPermission, hasRole, isSupervisor, isCLevel };
}
