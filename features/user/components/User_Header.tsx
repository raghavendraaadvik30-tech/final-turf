
"use client";

import Link from "next/link";
import { useUser, UserButton } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { ChevronDown, FileText, CirclePlus } from "lucide-react";

import "../user.css";

export default function User_Header() {
  const { user, isLoaded, isSignedIn } = useUser();
  const router = useRouter();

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
          <span className="user-header__logo" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none">
              <path
                d="M24 2.8 43 13.4v21.2L24 45.2 5 34.6V13.4L24 2.8Z"
                stroke="currentColor"
                strokeWidth="3"
              />
              <path
                d="m24 12 10.5 6v12L24 36l-10.5-6V18L24 12Z"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <circle cx="24" cy="24" r="4" fill="currentColor" />
            </svg>
          </span>

          <span className="user-header__brand-copy">
            <span className="user-header__brand-name">
              GAME<span>SPOT</span>
            </span>
            <span className="user-header__tagline">
              PLAY MORE. BOOK SMART.
            </span>
          </span>
        </Link>

        <nav
          className="user-header__actions"
          aria-label="User navigation"
        >
          {isLoaded && isSignedIn && (
            <>
              <div className="user-header__profile">
                <span
                  className="user-header__avatar"
                  onClick={() => router.push("/profile")}
                  style={{ cursor: "pointer" }}
                >
                  {initials}
                </span>

                <button
                  type="button"
                  className="user-header__profile-button"
                  onClick={() => router.push("/profile")}
                >
                  <span>{name === "My Profile" ? name : "My Profile"}</span>
                  <ChevronDown size={16} />
                </button>

                <div className="user-header__clerk-button">
                  <UserButton />
                </div>
              </div>

              <Link
                href="/invoices"
                className="user-header__invoices"
              >
                <FileText size={18} />
                <span>Invoices</span>
              </Link>

              <span className="user-header__divider" />

              <button
                type="button"
                className="user-header__book-button"
                onClick={() => router.push("/my-bookings")}
              >
                <CirclePlus size={17} />
                <span>Bookings</span>
              </button>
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
