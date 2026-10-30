
import Admin_Header from "@/features/admin/components/Admin_Header";
import Admin_BlockDates from "@/features/admin/components/Admin_BlockDates";

export default function AdminBlockDatesPage() {
  return (
    <>
      <Admin_Header activePage="Block Dates" />
      <Admin_BlockDates />
    </>
  );
}
