
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  CalendarDays,
  CircleUserRound,
  CircleDot,
  CircleCheck,
  Clock3,
  XCircle,
  CircleX,
} from "lucide-react";
import "../admin.css";

type BookingStatus = "Confirmed" | "Pending" | "Cancelled";

type Booking = {
  id: number;
  user: string;
  date: string;
  time: string;
  sport: "Cricket" | "Football";
  amount: number;
  status: BookingStatus;
};

const initialBookings: Booking[] = [
  {
    id: 1,
    user: "Rahul Kumar",
    date: "27 Oct",
    time: "06:00 PM",
    sport: "Cricket",
    amount: 1000,
    status: "Confirmed",
  },
  {
    id: 2,
    user: "Sneha M",
    date: "27 Oct",
    time: "07:00 PM",
    sport: "Football",
    amount: 800,
    status: "Confirmed",
  },
  {
    id: 3,
    user: "Arjun S",
    date: "27 Oct",
    time: "08:00 PM",
    sport: "Cricket",
    amount: 1000,
    status: "Pending",
  },
  {
    id: 4,
    user: "Priya N",
    date: "27 Oct",
    time: "09:00 PM",
    sport: "Football",
    amount: 800,
    status: "Confirmed",
  },
  {
    id: 5,
    user: "Karthik R",
    date: "27 Oct",
    time: "10:00 PM",
    sport: "Cricket",
    amount: 1000,
    status: "Cancelled",
  },
];

export default function Admin_Bookings() {
  const router = useRouter();
  const [bookings] = useState<Booking[]>(initialBookings);

  function exportReport() {
    const headers = [
      "Booking ID",
      "User",
      "Date",
      "Time",
      "Sport",
      "Amount",
      "Status",
    ];

    const rows = bookings.map((booking) => [
      booking.id,
      booking.user,
      booking.date,
      booking.time,
      booking.sport,
      booking.amount,
      booking.status,
    ]);

    const csv = [
      headers.join(","),
      ...rows.map((row) =>
        row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")
      ),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Green-Turf-Bookings-Report.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  function getStatusIcon(status: BookingStatus) {
    switch (status) {
      case "Confirmed":
        return <CircleCheck size={13} />;
      case "Pending":
        return <Clock3 size={13} />;
      case "Cancelled":
        return <CircleX size={13} />;
    }
  }

  return (
    <main className="admin-bookings-page">
      <div className="admin-bookings-container">

        <div className="admin-bookings-toolbar">
          <button
            type="button"
            className="admin-export-button"
            onClick={exportReport}
          >
            <Download size={19} />
            Export Report
          </button>
        </div>

        <section className="admin-bookings-card">
          <div className="admin-bookings-card__header">
            <h1>Today’s Bookings</h1>

            <button
              type="button"
              className="admin-bookings-view-all"
              onClick={() => router.push("/admin/bookings")}
            >
              View All
              <span>›</span>
            </button>
          </div>

          <div className="admin-bookings-table-wrapper">
            <table className="admin-bookings-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>User</th>
                  <th>Date &amp; Time</th>
                  <th>Sport</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>{booking.id}</td>

                    <td>
                      <div className="admin-booking-user">
                        <span className="admin-booking-avatar">
                          <CircleUserRound size={25} />
                        </span>
                        <strong>{booking.user}</strong>
                      </div>
                    </td>

                    <td>
                      <div className="admin-booking-date">
                        <CalendarDays size={18} />
                        <span>
                          {booking.date}, {booking.time}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="admin-booking-sport">
                        {booking.sport === "Cricket" ? (
                          <span className="admin-cricket-icon">🏏</span>
                        ) : (
                          <span className="admin-football-icon">⚽</span>
                        )}
                        {booking.sport}
                      </div>
                    </td>

                    <td className="admin-booking-amount">
                      ₹{booking.amount.toLocaleString("en-IN")}
                    </td>

                    <td>
                      <span
                        className={`admin-booking-status ${booking.status.toLowerCase()}`}
                      >
                        {getStatusIcon(booking.status)}
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

      </div>
    </main>
  );
}
