"use client";

import React from "react";
import { usePermission } from "@/hooks/usePermission";
import { CmoStaffAccountsView } from "@/components/cmo/CmoStaffAccountsView";

export default function AdminSupervisorStaffPage() {
  const { isCLevel } = usePermission();

  return (
    <div className="px-3 sm:px-6 pt-1 pb-8">
      <CmoStaffAccountsView
        mode={isCLevel() ? "c_level" : "supervisor"}
        supervisorDivision="ADMIN"
      />
    </div>
  );
}
