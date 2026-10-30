
import Admin_Dashboard from "@/features/admin/components/Admin_Dashboard";
import Admin_Header from "@/features/admin/components/Admin_Header";

export default function AdminDashboardPage() {
  return (
    <>
      <Admin_Header activePage="Dashboard" />
      <Admin_Dashboard />
    </>
  );
}
