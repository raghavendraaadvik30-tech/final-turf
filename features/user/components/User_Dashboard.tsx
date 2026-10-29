
"use client";

import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  ArrowRight,
  Compass,
} from "lucide-react";

import "../user.css";

const featuredVenue = {
  id: "turf-1",
  name: "Apex Arena — Koramangala",
  city: "Bangalore",
  image:
    "https://images.unsplash.com/photo-1522778119026-d647f0596c20?auto=format&fit=crop&w=1000&q=85",
};

export default function User_Dashboard() {
  const { user, isLoaded } = useUser();
  const router = useRouter();

  // Demo values matching the reference design.
  // Connect these to your booking API when ready.
  const stats = {
    upcomingBookings: 2,
    totalBookings: 4,
    completedBookings: 1,
  };


  const playerName =
    user?.fullName ||
    user?.firstName ||
    user?.username ||
    "Player";

  if (!isLoaded) {
    return (
      <main className="user-dashboard">
        <p>Loading your dashboard...</p>
      </main>
    );
  }

  return (
    <main className="user-dashboard">
      <div className="user-dashboard__inner">
        <section className="user-dashboard__header">
          <div>
            <h1 className="user-dashboard__welcome-title">
              WELCOME BACK,{" "}
              <span>{playerName.toUpperCase()}</span>
            </h1>

            <p className="user-dashboard__welcome-description">
              Track your upcoming slots, demo payment history, and match records.
            </p>
          </div>
        </section>

        <section
          className="user-dashboard__stats-grid"
          aria-label="Booking statistics"
        >
          <article className="user-dashboard__stat-card">
            <div>
              <p>UPCOMING SLOTS</p>
              <h2>{stats.upcomingBookings}</h2>
              <span>Confirmed matches</span>
            </div>
            <div className="user-dashboard__stat-icon">
              <Clock size={27} />
            </div>
          </article>

          <article className="user-dashboard__stat-card">
            <div>
              <p>TOTAL BOOKINGS</p>
              <h2>{stats.totalBookings}</h2>
              <span>All-time sessions</span>
            </div>
            <div className="user-dashboard__stat-icon">
              <Calendar size={27} />
            </div>
          </article>

          <article className="user-dashboard__stat-card">
            <div>
              <p>COMPLETED</p>
              <h2>{stats.completedBookings}</h2>
              <span>Matches played</span>
            </div>
            <div className="user-dashboard__stat-icon">
              <CheckCircle2 size={27} />
            </div>
          </article>
        </section>

        <section className="user-dashboard__venues">
          <div className="user-dashboard__section-title">
            <h2>Active &amp; Upcoming Bookings</h2>

            <button
              type="button"
              className="user-dashboard__view-all"
              onClick={() => router.push("/my-bookings")}
            >
              Bookings ({stats.totalBookings})
              <ArrowRight size={17} />
            </button>
          </div>

          <div className="user-dashboard__venue-grid">
            <article className="user-dashboard__venue-card">
              <div className="user-dashboard__venue-image-wrap">
                <img
                  className="user-dashboard__venue-image"
                  src={featuredVenue.image}
                  alt={featuredVenue.name}
                />

                <span className="user-dashboard__venue-tag">
                  <Compass size={14} />
                  Private Turf
                </span>
              </div>

              <div className="user-dashboard__venue-content">
                <div className="user-dashboard__venue-info">
                  <h3>{featuredVenue.name}</h3>
                  <p>
                    <MapPin size={17} />
                    {featuredVenue.city}
                  </p>
                </div>

                <button
                  type="button"
                  className="user-dashboard__venue-select"
                  onClick={() => router.push("/bookings")}
                >
                  Select <ArrowRight size={17} />
                </button>
              </div>
            </article>
          </div>
        </section>
      </div>
    </main>
  );
}
