import Link from "next/link";
import { UserButton } from "@clerk/nextjs";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/venue", label: "Venues" },
  { href: "/bookings", label: "My Bookings" },
  { href: "/profile", label: "Profile" },
];

export default function User_Header() {
  return (
    <header className="user-header">
      <div className="user-header__inner">
        <Link href="/dashboard" className="user-header__brand">
          <span aria-hidden="true">◇</span> <strong>GAMESPOT</strong>
        </Link>

        <nav className="user-header__nav" aria-label="User navigation">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>

        <UserButton />
      </div>
    </header>
  );
}
