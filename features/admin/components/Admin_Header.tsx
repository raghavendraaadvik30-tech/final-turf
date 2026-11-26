"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserCircle, ChevronDown } from "lucide-react";

const navigation = [
  { label: "Dashboard", href: "/admin/dashboard" },
  { label: "Bookings", href: "/admin/bookings" },
  { label: "Turfs", href: "/admin/turfs" },
  { label: "Sports & Courts", href: "/admin/sports-courts" },
  { label: "Time Slots & Pricing", href: "/admin/time-slots" },
  { label: "Block Dates", href: "/admin/blocked-dates" },
];

export default function Admin_Header() {
  const pathname = usePathname();

  return (
    <header className="gamespot-admin-header">
      {/* Branding */}
      <Link
        href="/admin/dashboard"
        className="gamespot-admin-brand"
        aria-label="GameSpot Admin Home"
      >
        <img
          src="/logo-light.png"
          alt="GameSpot"
          className="gamespot-admin-logo-img"
        />
      </Link>

      {/* Navigation */}
      <nav
        className="gamespot-admin-navigation"
        aria-label="Admin navigation"
      >
        {navigation.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`gamespot-admin-nav-link ${isActive ? "active" : ""
                }`}
              aria-current={isActive ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Right actions */}
      <div className="gamespot-admin-actions">
        <Link
          href="/admin/profile"
          className="gamespot-admin-profile"
          aria-label="Admin profile"
        >
          <UserCircle size={30} />
          <span>Admin</span>
          <ChevronDown size={16} />
        </Link>
      </div>
    </header>
  );
}
