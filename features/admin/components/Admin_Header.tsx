
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
    CalendarDays,
    ChevronDown,
    Menu,
    X,
    UserCircle,
} from "lucide-react";
import "./User_Header.css";

const navigation = [
    { label: "Dashboard", href: "/admin/dashboard" },
    { label: "Bookings", href: "/admin/bookings" },
    { label: "Time Slots & Pricing", href: "/admin/time-slots" },
    { label: "Block Dates", href: "/admin/blocked-dates" },
    { label: "Users", href: "/admin/users" },
    { label: "Reports", href: "/admin/reports" },
];

export default function User_Header() {
    const pathname = usePathname();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);

    return (
        <header className="user-header">
            <div className="user-header__inner">
                <Link href="/admin/dashboard" className="user-header__brand">
                    <span className="user-header__logo">⚽</span>

                    <span className="user-header__brand-text">
                        <strong>GREEN TURF ARENA</strong>
                        <small>ADMIN PANEL</small>
                    </span>
                </Link>

                <button
                    type="button"
                    className="user-header__mobile-toggle"
                    aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                >
                    {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
                </button>

                <nav
                    className={`user-header__nav ${mobileMenuOpen ? "user-header__nav--open" : ""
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
                                className={`user-header__nav-link ${active ? "user-header__nav-link--active" : ""
                                    }`}
                                onClick={() => setMobileMenuOpen(false)}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="user-header__actions">
                    <button
                        type="button"
                        className="user-header__date"
                        aria-label="Selected date range"
                    >
                        <CalendarDays size={15} />
                        <span>Oct 20, 2026 - Oct 27, 2026</span>
                    </button>

                    <div className="user-header__profile-wrapper">
                        <button
                            type="button"
                            className="user-header__profile"
                            onClick={() => setProfileOpen(!profileOpen)}
                            aria-expanded={profileOpen}
                        >
                            <span className="user-header__avatar">
                                <UserCircle size={23} />
                            </span>
                            <span>Admin</span>
                            <ChevronDown size={14} />
                        </button>

                        {profileOpen && (
                            <div className="user-header__profile-menu">
                                <Link
                                    href="/admin/profile"
                                    onClick={() => setProfileOpen(false)}
                                >
                                    My Profile
                                </Link>

                                <button
                                    type="button"
                                    onClick={() => setProfileOpen(false)}
                                >
                                    Close Menu
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
}
