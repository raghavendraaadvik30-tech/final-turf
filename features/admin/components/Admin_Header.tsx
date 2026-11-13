"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  UserCircle,
  ChevronDown,
} from "lucide-react";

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
  const router = useRouter();

  return (
    <header className="gamespot-admin-header">
      {/* Branding */}
      <Link
        href="/admin/dashboard"
        className="gamespot-admin-brand"
      >
        <div className="gamespot-admin-logo">
          <svg viewBox="0 0 64 64" fill="none">
            <path
              d="M32 3L57 17V47L32 61L7 47V17L32 3Z"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              d="M32 15L46 23V41L32 49L18 41V23L32 15Z"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              d="M32 25L39 29V36L32 40L25 36V29L32 25Z"
              fill="currentColor"
            />
          </svg>
        </div>

        <div className="gamespot-admin-brand-text">
          <h2>
            GAME<span>SPOT</span>
          </h2>
          <p>PLAY MORE. BOOK SMART.</p>
        </div>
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
        {/* <div className="gamespot-admin-date">
          <CalendarDays size={17} />
          <span>Oct 20, 2026 – Oct 27, 2026</span>
        </div> */}

        <button
          type="button"
          className="gamespot-admin-profile"
          aria-label="Admin profile"
          onClick={() => router.push("/admin/profile")}
        >
          <UserCircle size={30} />
          <span>Admin</span>
          <ChevronDown size={16} />
        </button>
      </div>
    </header>
  );
}
