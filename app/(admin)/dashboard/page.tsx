
import Admin_Header from "@/features/admin/components/Admin_Header";
import Admin_Dashboard from "@/features/admin/components/Admin_Dashboard";

export default function AdminDashboardPage() {
    return (
        <>
            <Admin_Header activePage="Dashboard" />
            <Admin_Dashboard />
        </>
    );
}
