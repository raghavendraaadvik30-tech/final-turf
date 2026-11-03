"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Download, UserRound, Phone, CircleCheck, CircleX, Clock3, ChevronRight } from "lucide-react";
import * as XLSX from "xlsx";
import "../admin.css";

export type BookingStatus = "Confirmed" | "Pending" | "Cancelled";
export type BookingSport = "Cricket" | "Football";
export type BookingCourt = "Court 1" | "Court 2" | "Combined Court";

export type AdminBooking = {
  id: string;
  userName: string;
  phoneNumber: string;
  date: string; // YYYY-MM-DD
  time: string;
  sport: BookingSport;
  court: BookingCourt;
  amount: number;
  status: BookingStatus;
};

const demoBookings: AdminBooking[] = [
  { id: "GSB123460", userName: "Rahul Kumar", phoneNumber: "9876543210", date: "2026-10-27", time: "06:00 PM", sport: "Cricket", court: "Court 1", amount: 1000, status: "Confirmed" },
  { id: "GSB123461", userName: "Sneha M", phoneNumber: "9845012345", date: "2026-10-27", time: "07:00 PM", sport: "Football", court: "Combined Court", amount: 800, status: "Confirmed" },
  { id: "GSB123462", userName: "Arjun S", phoneNumber: "9988776655", date: "2026-10-28", time: "08:00 PM", sport: "Cricket", court: "Court 2", amount: 1000, status: "Pending" },
  { id: "GSB123463", userName: "Priya N", phoneNumber: "9876123450", date: "2026-10-29", time: "09:00 PM", sport: "Football", court: "Court 1", amount: 800, status: "Confirmed" },
  { id: "GSB123464", userName: "Karthik R", phoneNumber: "9900123456", date: "2026-10-30", time: "10:00 PM", sport: "Cricket", court: "Combined Court", amount: 1000, status: "Cancelled" },
  { id: "GSB123465", userName: "Meera P", phoneNumber: "9845123001", date: "2026-11-02", time: "06:00 PM", sport: "Football", court: "Court 2", amount: 800, status: "Confirmed" },
  { id: "GSB123466", userName: "Vikram H", phoneNumber: "9900456123", date: "2026-11-05", time: "07:00 PM", sport: "Cricket", court: "Court 1", amount: 1000, status: "Pending" },
  { id: "GSB123467", userName: "Ananya R", phoneNumber: "9845098765", date: "2026-11-12", time: "08:00 PM", sport: "Football", court: "Combined Court", amount: 800, status: "Confirmed" },
  { id: "GSB123468", userName: "Rohit K", phoneNumber: "9988001122", date: "2026-11-18", time: "09:00 PM", sport: "Cricket", court: "Court 2", amount: 1000, status: "Cancelled" },
  { id: "GSB123469", userName: "Divya S", phoneNumber: "9876501234", date: "2026-11-25", time: "06:00 PM", sport: "Football", court: "Court 1", amount: 800, status: "Confirmed" },
];

type Props = {
  bookings?: AdminBooking[];
  loading?: boolean;
  onViewAll?: () => void;
};

const formatDate = (date: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

const formatMoney = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

export default function Admin_TodaysBookings({ bookings, loading = false, onViewAll }: Props) {
  const [showAll, setShowAll] = useState(false);
  const records = bookings ?? demoBookings;

  // View All covers the previous and current calendar months (two months).
  const twoMonthRecords = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    start.setMonth(start.getMonth() - 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return records.filter((item) => {
      const date = new Date(`${item.date}T12:00:00`);
      return date >= start && date < end;
    });
  }, [records]);

  const visibleRecords = showAll ? twoMonthRecords : records.slice(0, 5);

  function exportExcel() {
    const rows = twoMonthRecords.map((item, index) => ({
      "S. No.": index + 1,
      "Booking ID": item.id,
      "User": item.userName,
      "Phone Number": item.phoneNumber,
      "Date": formatDate(item.date),
      "Time": item.time,
      "Sport": item.sport,
      "Court": item.court,
      "Amount (INR)": item.amount,
      "Status": item.status,
    }));

    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet["!cols"] = [
      { wch: 9 }, { wch: 16 }, { wch: 22 }, { wch: 17 }, { wch: 14 },
      { wch: 14 }, { wch: 14 }, { wch: 19 }, { wch: 16 }, { wch: 14 },
    ];
    if (rows.length) sheet["!autofilter"] = { ref: `A1:J${rows.length + 1}` };

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Bookings");
    XLSX.writeFile(workbook, `GameSpot_Bookings_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  return (
    <section className="gs-bookings-section">
      <div className="gs-bookings-toolbar">
        <div className="gs-brand-lockup">
          <div className="gs-brand-mark" aria-hidden="true">G</div>
          <div>
            <div className="gs-brand-name">GAME<span>SPOT</span></div>
            <div className="gs-brand-tagline">PLAY MORE. BOOK SMART.</div>
          </div>
        </div>
        <button type="button" className="gs-export-button" onClick={exportExcel}>
          <Download size={18} /> Export Report
        </button>
      </div>

      <div className="gs-bookings-card">
        <div className="gs-bookings-card-heading">
          <div>
            <h2>{showAll ? "All Bookings" : "Today's Bookings"}</h2>
            {showAll && <p>Bookings across the previous and current calendar months.</p>}
          </div>
          <button
            type="button"
            className="gs-view-all"
            onClick={() => {
              setShowAll((current) => !current);
              onViewAll?.();
            }}
          >
            {showAll ? "Show Less" : "View All"} <ChevronRight size={19} />
          </button>
        </div>

        <div className="gs-table-wrap">
          <table className="gs-bookings-table">
            <thead>
              <tr>
                <th>#</th><th>User</th><th>Phone Number</th><th>Date &amp; Time</th>
                <th>Sport</th><th>Court</th><th>Amount</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="gs-empty-state">Loading bookings...</td></tr>
              ) : visibleRecords.length === 0 ? (
                <tr><td colSpan={8} className="gs-empty-state">No bookings found for this period.</td></tr>
              ) : visibleRecords.map((booking, index) => (
                <tr key={booking.id}>
                  <td className="gs-row-number">{index + 1}</td>
                  <td><div className="gs-user-cell"><span className="gs-user-icon"><UserRound size={19} /></span>{booking.userName}</div></td>
                  <td><div className="gs-icon-cell"><Phone size={17} /><span>{booking.phoneNumber}</span></div></td>
                  <td><div className="gs-icon-cell"><CalendarDays size={18} /><span>{formatDate(booking.date)}, {booking.time}</span></div></td>
                  <td><span className="gs-sport-cell"><span className="gs-sport-icon">{booking.sport === "Cricket" ? "🏏" : "⚽"}</span>{booking.sport}</span></td>
                  <td><span className="gs-court-pill">{booking.court}</span></td>
                  <td className="gs-amount">{formatMoney(booking.amount)}</td>
                  <td>
                    <span className={`gs-status-pill ${booking.status.toLowerCase()}`}>
                      {booking.status === "Confirmed" && <CircleCheck size={16} />}
                      {booking.status === "Pending" && <Clock3 size={16} />}
                      {booking.status === "Cancelled" && <CircleX size={16} />}
                      {booking.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="gs-bookings-footer">
          Showing {visibleRecords.length} of {twoMonthRecords.length} bookings in the two-month view
        </div>
      </div>
    </section>
  );
}
