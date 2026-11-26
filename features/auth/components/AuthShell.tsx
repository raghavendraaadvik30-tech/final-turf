import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand" aria-label="GameSpot Home">
        <img
          src="/logo.jpeg"
          alt="GameSpot"
          className="auth-brand__logo"
        />
      </Link>
      {children}
    </main>
  );
}
