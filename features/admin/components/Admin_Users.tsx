
"use client";

import { useRouter } from "next/navigation";
import { CircleUserRound } from "lucide-react";
import "../admin.css";

type UserLogin = {
  id: number;
  name: string;
  email: string;
  phone: string;
  lastLogin: string;
  status: "Active" | "Inactive";
};

const recentLogins: UserLogin[] = [
  {
    id: 1,
    name: "Rahul Kumar",
    email: "rahul@gmail.com",
    phone: "9876543210",
    lastLogin: "27 Oct 10:30 AM",
    status: "Active",
  },
  {
    id: 2,
    name: "Sneha M",
    email: "sneha@gmail.com",
    phone: "9876543211",
    lastLogin: "27 Oct 09:45 AM",
    status: "Active",
  },
  {
    id: 3,
    name: "Arjun S",
    email: "arjun@gmail.com",
    phone: "9876543212",
    lastLogin: "26 Oct 11:30 PM",
    status: "Active",
  },
  {
    id: 4,
    name: "Priya N",
    email: "priya@gmail.com",
    phone: "9876543213",
    lastLogin: "26 Oct 04:30 PM",
    status: "Active",
  },
  {
    id: 5,
    name: "Karthik R",
    email: "karthik@gmail.com",
    phone: "9876543214",
    lastLogin: "25 Oct 08:05 PM",
    status: "Inactive",
  },
];

export default function Admin_RecentLogins() {
  const router = useRouter();

  return (
    <section className="admin-recent-logins">
      <div className="admin-recent-logins__header">
        <h2>Recent User Logins</h2>

        <button
          type="button"
          onClick={() => router.push("/admin/users")}
        >
          View All
        </button>
      </div>

      <div className="admin-recent-logins__table-wrapper">
        <table className="admin-recent-logins__table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Last Login</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {recentLogins.map((user) => (
              <tr key={user.id}>
                <td>{user.id}</td>

                <td>
                  <div className="admin-recent-user">
                    <CircleUserRound size={14} />
                    <span>{user.name}</span>
                  </div>
                </td>

                <td>{user.email}</td>
                <td>{user.phone}</td>
                <td>{user.lastLogin}</td>

                <td>
                  <span
                    className={`admin-login-status ${user.status.toLowerCase()}`}
                  >
                    {user.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
