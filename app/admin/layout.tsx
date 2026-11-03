
import type { ReactNode } from "react";
import Admin_Header from "@/features/admin/components/Admin_Header";
import "@/features/admin/admin.css";

export default function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Admin_Header />

      <div className="admin-page-content">
        {children}
      </div>
    </>
  );
}
