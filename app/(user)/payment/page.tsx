import { redirect } from "next/navigation";

// Payment is shown as a popup from the booking details page.
export default function Page() {
  redirect("/dashboard");
}
