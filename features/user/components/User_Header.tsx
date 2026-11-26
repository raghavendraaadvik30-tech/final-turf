
"use client";

import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { ChevronDown, FileText, CirclePlus } from "lucide-react";

import "../user.css";

export default function User_Header() {
  const { user, isLoaded, isSignedIn } = useUser();

  const name =
    user?.firstName || user?.username || "My Profile";

  const initials = (
    user?.firstName?.[0] ||
    user?.username?.[0] ||
    "U"
  ).toUpperCase();

  return (
    <header className="user-header">
      <div className="user-header__inner">
        <Link
          href="/dashboard"
          className="user-header__brand"
          aria-label="GameSpot home"
        >
          <img
            src="/logo-light.png"
            alt="GameSpot"
            className="user-header__logo-img"
          />
        </Link>

        <nav
          className="user-header__actions"
          aria-label="User navigation"
        >
          {isLoaded && isSignedIn && (
            <>
              <Link
                href="/profile"
                className="user-header__profile"
                style={{ cursor: "pointer", textDecoration: "none" }}
              >
                <span className="user-header__avatar">
                  {initials}
                </span>

                <span className="user-header__profile-button">
                  <span>{name === "My Profile" ? name : "My Profile"}</span>
                  <ChevronDown size={16} />
                </span>
              </Link>

              <Link
                href="/invoices"
                className="user-header__invoices"
              >
                <FileText size={18} />
                <span>Invoices</span>
              </Link>

              <span className="user-header__divider" />

              <Link
                href="/my-bookings"
                className="user-header__book-button"
              >
                <CirclePlus size={17} />
                <span>Bookings</span>
              </Link>
            </>
          )}

          {isLoaded && !isSignedIn && (
            <Link
              href="/sign-in"
              className="user-header__book-button"
            >
              Login
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
