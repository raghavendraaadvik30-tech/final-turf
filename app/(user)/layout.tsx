import "../../features/user/user.css";

import type { ReactNode } from "react";
import User_Header from "@/features/user/components/User_Header";

export default function UserLayout({ children }: { children: ReactNode }) {
  return (
    <div className="user-shell">
      <User_Header />
      <main className="user-main">{children}</main>
    </div>
  );
}
