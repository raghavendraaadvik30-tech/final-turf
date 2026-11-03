"use client";

import { useState } from "react";
import { UserCircle, ChevronRight } from "lucide-react";
import "../admin.css";

type UserLogin = {
  id: number;
  name: string;
  email: string;
  phone: string;
  lastLogin: string;
  status: "Active" | "Inactive";
};

const loginData: UserLogin[] = [
  { id: 1, name: "Rahul Kumar", email: "rahul@gmail.com", phone: "9876543210", lastLogin: "27 Oct 10:30 AM", status: "Active" },
  { id: 2, name: "Sneha M", email: "sneha@gmail.com", phone: "9876543211", lastLogin: "27 Oct 09:45 AM", status: "Active" },
  { id: 3, name: "Arjun S", email: "arjun@gmail.com", phone: "9876543212", lastLogin: "26 Oct 11:30 PM", status: "Active" },
  { id: 4, name: "Priya N", email: "priya@gmail.com", phone: "9876543213", lastLogin: "26 Oct 04:30 PM", status: "Active" },
  { id: 5, name: "Karthik R", email: "karthik@gmail.com", phone: "9876543214", lastLogin: "25 Oct 08:05 PM", status: "Inactive" },
  { id: 6, name: "Ananya Rao", email: "ananya@gmail.com", phone: "9876543215", lastLogin: "25 Oct 06:20 PM", status: "Active" },
  { id: 7, name: "Vikram P", email: "vikram@gmail.com", phone: "9876543216", lastLogin: "24 Oct 09:10 AM", status: "Inactive" },
  { id: 8, name: "Megha K", email: "megha@gmail.com", phone: "9876543217", lastLogin: "23 Oct 07:45 PM", status: "Active" },
];

export default function Admin_RecentUserLogins() {
  const [showAll, setShowAll] = useState(false);
  const visibleUsers = showAll ? loginData : loginData.slice(0, 5);

  return (
    <section className="recent-logins-card">
      <div className="recent-logins-header">
        <h2>Recent User Logins</h2>
        <button
          type="button"
          className="recent-logins-view-all"
          onClick={() => setShowAll((current) => !current)}
        >
          {showAll ? "Show Less" : "View All"}
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="recent-logins-table-wrap">
        <table className="recent-logins-table">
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
            {visibleUsers.map((user) => (
              <tr key={user.id}>
                <td>{user.id}</td>
                <td>
                  <div className="recent-login-user">
                    <UserCircle size={17} />
                    <strong>{user.name}</strong>
                  </div>
                </td>
                <td>{user.email}</td>
                <td>{user.phone}</td>
                <td>{user.lastLogin}</td>
                <td>
                  <span
                    className={`recent-login-status ${user.status === "Active" ? "is-active" : "is-inactive"
                      }`}
                  >
                    {user.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="recent-logins-note">
        Showing {visibleUsers.length} of {loginData.length} sample users
      </p>
    </section>
  );
}
