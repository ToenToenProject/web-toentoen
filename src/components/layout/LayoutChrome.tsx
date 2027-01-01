"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { AuthProvider } from "@/context/AuthContext";
import { NotificationProvider } from "@/context/NotificationContext";
import { WorkHoursProvider } from "@/context/WorkHoursContext";
import { EarlyAccessProvider } from "@/context/EarlyAccessContext";
import { EarlyAccessModal } from "@/components/common/EarlyAccessModal";
import { NotificationPopupModal } from "@/components/layout/NotificationPopupModal";
import { WorkHoursGlobalGuard } from "@/components/work-hours/WorkHoursGlobalGuard";
import { DeviceSecurityGate } from "@/components/auth/DeviceSecurityGate";

const INTERNAL_PREFIXES = [
  "/admin",
  "/sales",
  "/cmo",
  "/coo",
  "/ceo",
  "/social-media",
  "/customer-service",
  "/profile",
  "/work-hours",
  "/devices",
  "/org-chart",
];

export const LayoutChrome = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname();
  // Suppress marketing chrome on internal operational dashboards
  const isInternalAdmin = INTERNAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const hideChrome = isInternalAdmin;

  return (
    <AuthProvider>
      <EarlyAccessProvider>
        {hideChrome ? (
          <NotificationProvider>
            <WorkHoursProvider>
              <main className="min-h-screen bg-white">{children}</main>
              <NotificationPopupModal />
              <WorkHoursGlobalGuard />
              <DeviceSecurityGate />
            </WorkHoursProvider>
          </NotificationProvider>
        ) : (
          <div className="flex min-h-screen flex-col bg-white">
            <Header />
            <main className="flex-1 flex flex-col bg-white">{children}</main>
            <Footer />
            <EarlyAccessModal />
          </div>
        )}
      </EarlyAccessProvider>
    </AuthProvider>
  );
};
