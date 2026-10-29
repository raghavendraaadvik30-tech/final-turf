import type { ReactNode } from "react";
import Admin_Header from "@/features/admin/components/Admin_Header";

// Role check happens in proxy.ts (only role === "admin" can reach /admin/*).
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shell">
      <Admin_Header />
      {children}
    </div>
  );
}
