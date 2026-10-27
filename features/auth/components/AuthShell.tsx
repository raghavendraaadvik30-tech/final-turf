import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link href="/" className="auth-brand">
        <span aria-hidden="true">◇</span>
        <div>
          GAMESPOT
          <small>PLAY MORE. SCORE MORE.</small>
        </div>
      </Link>
      {children}
    </main>
  );
}
