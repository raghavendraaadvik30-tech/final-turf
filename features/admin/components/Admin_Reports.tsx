
"use client";

import { useRouter } from "next/navigation";
import {
  IndianRupee,
  CalendarDays,
  Users,
  Download,
  ChevronRight,
} from "lucide-react";

import "../admin.css";

const quickActions = [
  {
    id: "pricing",
    title: "Update Pricing",
    description: "Change slot prices",
    icon: IndianRupee,
    action: "navigate",
    path: "/admin/time-slots",
  },
  {
    id: "blocks",
    title: "Manage Block Dates",
    description: "Block slots or dates",
    icon: CalendarDays,
    action: "navigate",
    path: "/admin/blocked-dates",
  },
  {
    id: "bookings",
    title: "View Bookings",
    description: "All bookings list",
    icon: Users,
    action: "navigate",
    path: "/admin/bookings",
  },
  {
    id: "reports",
    title: "Export Reports",
    description: "Download Excel",
    icon: Download,
    action: "export",
    path: "",
  },
];

const demoBookings = [
  ["Booking ID", "User", "Date", "Time", "Sport", "Amount", "Status"],
  ["GSB123456", "Rahul Kumar", "27 Oct 2026", "06:00 PM", "Cricket", "1000", "Confirmed"],
  ["GSB123457", "Sneha M", "27 Oct 2026", "07:00 PM", "Football", "800", "Confirmed"],
  ["GSB123458", "Arjun S", "27 Oct 2026", "08:00 PM", "Cricket", "1000", "Pending"],
  ["GSB123459", "Priya N", "27 Oct 2026", "09:00 PM", "Football", "800", "Confirmed"],
  ["GSB123460", "Karthik R", "27 Oct 2026", "10:00 PM", "Cricket", "1000", "Cancelled"],
];

function exportBookings() {
  const csvContent = demoBookings
    .map((row) =>
      row
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "Green-Turf-Arena-Bookings.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
}

export default function Admin_QuickActions() {
  const router = useRouter();

  function handleAction(id: string, path: string) {
    if (id === "reports") {
      exportBookings();
      return;
    }

    router.push(path);
  }

  return (
    <section className="admin-quick-actions">
      <h2>Quick Actions</h2>

      <div className="admin-quick-actions__grid">
        {quickActions.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              type="button"
              className="admin-quick-action-card"
              onClick={() => handleAction(item.id, item.path)}
            >
              <span className="admin-quick-action-icon">
                <Icon size={21} />
              </span>

              <span className="admin-quick-action-content">
                <strong>{item.title}</strong>
                <small>{item.description}</small>
              </span>

              <ChevronRight
                className="admin-quick-action-arrow"
                size={17}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
