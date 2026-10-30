import Admin_Header from "@/features/admin/components/Admin_Header";
import Admin_TimeSlots from "@/features/admin/components/Admin_TimeSlots";


export default function AdminTimeSlotsPage() {
  return (
    <>
      <Admin_Header activePage="Time Slots & Pricing" />
      <Admin_TimeSlots />
    </>
  );
}