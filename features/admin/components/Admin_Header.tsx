
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import {
    CalendarDays,
    ChevronDown,
    Menu,
    X,
    UserCircle,
} from "lucide-react";
import "../admin.css";

const navigation = [
    { label: "Dashboard", href: "/admin/dashboard" },
    { label: "Bookings", href: "/admin/bookings" },
    { label: "Time Slots & Pricing", href: "/admin/time-slots" },
    { label: "Block Dates", href: "/admin/blocked-dates" },
    { label: "Users", href: "/admin/users" },
    { label: "Reports", href: "/admin/reports" },
];

export default function Admin_Header() {
    const pathname = usePathname();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const { signOut } = useClerk();
    const { user } = useUser();

    return (
        <header className="admin-header">
            <div className="admin-header__inner">
                <Link href="/admin/dashboard" className="admin-header__brand">
                    <span className="admin-header__logo">⚽</span>

                    <span className="admin-header__brand-text">
                        <strong>GREEN TURF ARENA</strong>
                        <small>ADMIN PANEL</small>
                    </span>
                </Link>

                <button
                    type="button"
                    className="admin-header__mobile-toggle"
                    aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                    {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
                </button>

                <nav
                    className={`admin-header__nav ${mobileMenuOpen ? "admin-header__nav--open" : ""
                        }`}
                    aria-label="Main navigation"
                >
                    {navigation.map((item) => {
                        const active =
                            pathname === item.href ||
                            (item.href !== "/admin/dashboard" &&
                                pathname.startsWith(`${item.href}/`));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`admin-header__nav-link ${active ? "admin-header__nav-link--active" : ""
                                    }`}
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="admin-header__actions">
                    <button
                        type="button"
                        className="admin-header__date"
                        aria-label="Selected date range"
                    >
                        <CalendarDays size={15} />
                        <span>Oct 20, 2026 - Oct 27, 2026</span>
                    </button>

                    <div className="admin-header__profile-wrapper">
                        <button
                            type="button"
                            className="admin-header__profile"
                            onClick={() => setProfileOpen(!profileOpen)}
                            aria-expanded={profileOpen}
                        >
                            <span className="admin-header__avatar">
                                <UserCircle size={23} />
                            </span>
                            <span>{user?.firstName || "Admin"}</span>
                            <ChevronDown size={14} />
                        </button>

                        {profileOpen && (
                            <div className="admin-header__profile-menu">
                                <Link
                                    href="/admin/profile"
                                    onClick={() => setProfileOpen(false)}
                                >
                                    My Profile
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => signOut({ redirectUrl: "/" })}
                                >
                                    Sign out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
