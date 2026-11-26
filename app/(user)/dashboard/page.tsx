import { redirect } from "next/navigation";
import User_Dashboard from "@/features/user/components/User_Dashboard";
import { requireAuth } from "@/server/lib/guards";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  try {
    const user = await requireAuth();
    if (user.role === "admin") {
      redirect("/admin/dashboard");
    }
  } catch (err: any) {
    // If NEXT_REDIRECT, let it redirect!
    if (err?.digest?.startsWith("NEXT_REDIRECT")) {
      throw err;
    }
    // If not authenticated, let User_Dashboard render for public browsing
  }

  return <User_Dashboard />;
}
