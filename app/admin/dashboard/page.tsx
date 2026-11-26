import { redirect } from "next/navigation";
import Admin_Dashboard from "@/features/admin/components/Admin_Dashboard";
import { requireAdmin } from "@/server/lib/guards";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  try {
    await requireAdmin();
  } catch (err: any) {
    if (err?.digest?.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
    redirect("/sign-in");
  }

  return <Admin_Dashboard />;
}
