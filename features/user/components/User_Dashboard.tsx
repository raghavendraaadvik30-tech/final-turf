"use client"; 

import { useUser } from "@clerk/nextjs";
import User_Card from "./User_Card";

export default function User_Dashboard() {
  const { user } = useUser();
  const name = user?.firstName ?? user?.username ?? "Player";

  return (
    <section>
      <h1 className="user-title">Welcome, <span>{name}</span> 👋</h1>
      <p className="user-sub">What do you want to do today?</p>

      <div className="user-grid">
        <User_Card title="Find a Venue" text="Browse cricket & football turfs." href="/venue" />
        <User_Card title="My Bookings" text="See your upcoming and past bookings." href="/bookings" />
        <User_Card title="Payments" text="Check payment status." href="/payment" />
        <User_Card title="Invoices" text="Download your invoices." href="/invoice" />
        <User_Card title="Profile" text="Update your account details." href="/profile" />
      </div>
    </section>
  );
}
