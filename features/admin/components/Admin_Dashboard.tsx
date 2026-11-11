"use client";

import { useEffect, useState, useCallback, useTransition } from "react";
import {
  Users,
  CalendarCheck,
  Clock3,
  IndianRupee,
  CreditCard,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  Calendar,
} from "lucide-react";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import type { AdminDashboardData } from "@/server/modules/dashboard/dashboard.types";
import "../admin.css";

type PresetType = "7d" | "14d" | "30d" | "this_month" | "custom";

function formatDateYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getPresetRange(preset: PresetType): { from: string; to: string } {
  const today = new Date();
  const to = formatDateYmd(today);

  if (preset === "14d") {
    const fromDate = new Date(today);
    fromDate.setDate(fromDate.getDate() - 13);
    return { from: formatDateYmd(fromDate), to };
  }

  if (preset === "30d") {
    const fromDate = new Date(today);
    fromDate.setDate(fromDate.getDate() - 29);
    return { from: formatDateYmd(fromDate), to };
  }

  if (preset === "this_month") {
    const fromDate = new Date(today.getFullYear(), today.getMonth(), 1);
    return { from: formatDateYmd(fromDate), to };
  }

  // Default "7d"
  const fromDate = new Date(today);
  fromDate.setDate(fromDate.getDate() - 6);
  return { from: formatDateYmd(fromDate), to };
}

export default function Admin_Dashboard() {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activePreset, setActivePreset] = useState<PresetType>("7d");
  const [customFrom, setCustomFrom] = useState(() => getPresetRange("7d").from);
  const [customTo, setCustomTo] = useState(() => getPresetRange("7d").to);
  const [activeRange, setActiveRange] = useState(() => getPresetRange("7d"));

  const [, startTransition] = useTransition();

  const fetchDashboard = useCallback(async (from: string, to: string) => {
    try {
      setRefreshing(true);
      setError(null);

      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const res = await fetch(`/api/admin/dashboard?${params.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load dashboard data");
      }

      setDashboardData(json.data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard metrics";
      console.error("Error fetching dashboard data:", err);
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(activeRange.from, activeRange.to);
  }, [fetchDashboard, activeRange]);

  const handleSelectPreset = (preset: PresetType) => {
    setActivePreset(preset);
    if (preset !== "custom") {
      const range = getPresetRange(preset);
      setCustomFrom(range.from);
      setCustomTo(range.to);
      startTransition(() => {
        setActiveRange(range);
      });
    }
  };

  const handleApplyCustomDates = (e: React.FormEvent) => {
    e.preventDefault();
    if (customFrom > customTo) {
      setError("Start date cannot be after end date");
      return;
    }
    setActivePreset("custom");
    startTransition(() => {
      setActiveRange({ from: customFrom, to: customTo });
    });
  };

  // KPI card values
  const stats = [
    {
      label: "TOTAL USERS",
      value: dashboardData ? dashboardData.kpis.total_users.toLocaleString() : "—",
      icon: Users,
    },
    {
      label: "TOTAL BOOKINGS",
      value: dashboardData ? dashboardData.kpis.total_bookings.toLocaleString() : "—",
      icon: CalendarCheck,
    },
    {
      label: "BOOKED TIME SLOTS",
      value: dashboardData ? dashboardData.kpis.booked_time_slots.toLocaleString() : "—",
      icon: Clock3,
    },
    {
      label: "TOTAL REVENUE",
      value: dashboardData
        ? `₹${Number(dashboardData.kpis.total_revenue).toLocaleString("en-IN")}`
        : "—",
      icon: IndianRupee,
    },
    {
      label: "PENDING PAYMENTS",
      value: dashboardData
        ? `₹${Number(dashboardData.kpis.pending_payments).toLocaleString("en-IN")}`
        : "—",
      icon: CreditCard,
    },
  ];

  // Chart datasets
  const bookingData = dashboardData?.daily_bookings ?? [];
  const totalDailyBookings = bookingData.reduce(
    (sum, day) => sum + Number(day.cricket || 0) + Number(day.football || 0),
    0
  );

  const sportsItems = dashboardData?.sports_bookings.items ?? [];
  const totalSportsBookings = dashboardData?.sports_bookings.total ?? 0;
  const mostBookedSport = dashboardData?.sports_bookings.most_booked_sport ?? "None";

  // Recharts donut fallback when total is 0
  const donutChartData =
    totalSportsBookings > 0
      ? sportsItems
      : [{ name: "No Bookings", value: 1, color: "#E5E7EB" }];

  return (
    <main className="admin-dashboard">
      <div className="admin-dashboard__inner">
        {/* Dashboard Heading & Controls */}
        <section className="admin-dashboard__heading">
          <div>
            <h1>Dashboard</h1>
            <p>Overview of your turf bookings and performance</p>
          </div>

          <div className="admin-dashboard__controls">
            {/* Quick Presets */}
            <div className="admin-dashboard__presets" role="group" aria-label="Date range presets">
              <button
                type="button"
                className={`admin-dashboard__preset-btn ${activePreset === "7d" ? "active" : ""}`}
                onClick={() => handleSelectPreset("7d")}
              >
                7 Days
              </button>
              <button
                type="button"
                className={`admin-dashboard__preset-btn ${activePreset === "14d" ? "active" : ""}`}
                onClick={() => handleSelectPreset("14d")}
              >
                14 Days
              </button>
              <button
                type="button"
                className={`admin-dashboard__preset-btn ${activePreset === "30d" ? "active" : ""}`}
                onClick={() => handleSelectPreset("30d")}
              >
                30 Days
              </button>
              <button
                type="button"
                className={`admin-dashboard__preset-btn ${activePreset === "this_month" ? "active" : ""}`}
                onClick={() => handleSelectPreset("this_month")}
              >
                This Month
              </button>
              <button
                type="button"
                className={`admin-dashboard__preset-btn ${activePreset === "custom" ? "active" : ""}`}
                onClick={() => handleSelectPreset("custom")}
              >
                Custom
              </button>
            </div>

            {/* Custom Date Form (shown when custom preset is chosen) */}
            {activePreset === "custom" && (
              <form onSubmit={handleApplyCustomDates} className="admin-dashboard__custom-dates">
                <label>From:</label>
                <input
                  type="date"
                  className="admin-dashboard__date-input"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  required
                />
                <label>To:</label>
                <input
                  type="date"
                  className="admin-dashboard__date-input"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  required
                />
                <button type="submit" className="admin-dashboard__apply-btn">
                  Apply
                </button>
              </form>
            )}

            {/* Date Range Badge */}
            <div className="admin-dashboard__date" title="Selected Date Range">
              <CalendarCheck size={19} />
              <span>
                {dashboardData?.date_range.label || "Loading..."}
              </span>
            </div>

            {/* Refresh Button */}
            <button
              type="button"
              className={`admin-dashboard__refresh-btn ${refreshing ? "spinning" : ""}`}
              onClick={() => fetchDashboard(activeRange.from, activeRange.to)}
              title="Refresh dashboard metrics"
              aria-label="Refresh dashboard"
              disabled={refreshing}
            >
              <RefreshCw size={18} />
            </button>
          </div>
        </section>

        {/* Error Banner */}
        {error && (
          <div className="admin-dashboard__error-banner" role="alert">
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AlertCircle size={20} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className="admin-dashboard__error-retry"
              onClick={() => fetchDashboard(activeRange.from, activeRange.to)}
            >
              Retry
            </button>
          </div>
        )}

        {/* Statistics Cards */}
        <section
          className="admin-dashboard__stats"
          aria-label="Dashboard statistics"
        >
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article
                className="admin-stat-card"
                key={stat.label}
              >
                <div className="admin-stat-card__content">
                  <p>{stat.label}</p>
                  {loading && !dashboardData ? (
                    <div className="admin-stat-card__skeleton" />
                  ) : (
                    <h2>{stat.value}</h2>
                  )}
                </div>

                <div className="admin-stat-card__icon">
                  <Icon size={27} strokeWidth={2.2} />
                </div>
              </article>
            );
          })}
        </section>

        {/* Analytics Charts */}
        <section className="admin-dashboard__charts">
          {/* Daily Bookings Graph */}
          <article className="admin-chart-card admin-chart-card--trend">
            <div className="admin-chart-card__header">
              <div>
                <h2>Daily Bookings</h2>
                <p>Number of bookings for each day</p>
              </div>

              <div className="admin-chart-legend">
                <span>
                  <i className="legend-dot legend-dot--cricket" />
                  Cricket
                </span>

                <span>
                  <i className="legend-dot legend-dot--football" />
                  Football
                </span>
              </div>
            </div>

            <div className="admin-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={bookingData}
                  margin={{
                    top: 15,
                    right: 15,
                    left: -15,
                    bottom: 5,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="cricketGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#58A900"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="#58A900"
                        stopOpacity={0.02}
                      />
                    </linearGradient>

                    <linearGradient
                      id="footballGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#A8E600"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="100%"
                        stopColor="#A8E600"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="#E0E7EF"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="date"
                    tick={{
                      fill: "#1F2937",
                      fontSize: 12,
                    }}
                    axisLine={{ stroke: "#D1D5DB" }}
                    tickLine={false}
                  />

                  <YAxis
                    allowDecimals={false}
                    domain={[0, "auto"]}
                    tick={{
                      fill: "#1F2937",
                      fontSize: 12,
                    }}
                    axisLine={false}
                    tickLine={false}
                    width={35}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#FFFFFF",
                      border: "1px solid #D1D5DB",
                      borderRadius: "10px",
                      color: "#1F2937",
                    }}
                    labelStyle={{
                      color: "#1F2937",
                      fontWeight: 700,
                    }}
                    formatter={(value, name) => [
                      `${value} bookings`,
                      String(name).toLowerCase() === "cricket"
                        ? "Cricket"
                        : "Football",
                    ]}
                  />

                  <Area
                    type="monotone"
                    dataKey="cricket"
                    name="cricket"
                    stroke="#58A900"
                    strokeWidth={3}
                    fill="url(#cricketGradient)"
                    dot={{
                      r: 4,
                      fill: "#58A900",
                      strokeWidth: 2,
                    }}
                    activeDot={{ r: 6 }}
                  />

                  <Area
                    type="monotone"
                    dataKey="football"
                    name="football"
                    stroke="#A8E600"
                    strokeWidth={3}
                    fill="url(#footballGradient)"
                    dot={{
                      r: 4,
                      fill: "#A8E600",
                      stroke: "#58A900",
                      strokeWidth: 1,
                    }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="admin-chart-footer">
              <span>
                <TrendingUp size={17} />
                Daily booking comparison
              </span>

              <strong>
                {totalDailyBookings} bookings across {dashboardData?.date_range.days_count ?? 7} days
              </strong>
            </div>
          </article>

          {/* Sports Pie Chart */}
          <article className="admin-chart-card admin-chart-card--sports">
            <div className="admin-chart-card__header">
              <div>
                <h2>Sports-wise Bookings</h2>
                <p>Most frequently booked sport</p>
              </div>
            </div>

            <div className="admin-sports-chart">
              <div className="admin-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="63%"
                      outerRadius="88%"
                      paddingAngle={totalSportsBookings > 0 ? 3 : 0}
                      stroke="none"
                    >
                      {donutChartData.map((sport) => (
                        <Cell
                          key={sport.name}
                          fill={sport.color}
                        />
                      ))}
                    </Pie>

                    <Tooltip
                      contentStyle={{
                        background: "#FFFFFF",
                        border: "1px solid #D1D5DB",
                        borderRadius: "10px",
                        color: "#1F2937",
                      }}
                      formatter={(value, name) => [
                        `${totalSportsBookings > 0 ? value : 0} bookings`,
                        String(name),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="admin-donut__center">
                  <strong>{totalSportsBookings}</strong>
                  <span>Total Bookings</span>
                </div>
              </div>

              <div className="admin-sports-legend">
                {sportsItems.length === 0 ? (
                  <div style={{ color: "#6B7280", fontSize: "14px", padding: "10px 0" }}>
                    No sports found
                  </div>
                ) : (
                  sportsItems.map((sport) => {
                    return (
                      <div
                        className="admin-sports-legend__item"
                        key={sport.name}
                      >
                        <div className="admin-sports-legend__name">
                          <i
                            style={{
                              backgroundColor: sport.color,
                            }}
                          />
                          <span>{sport.name}</span>
                        </div>

                        <strong>{sport.value}</strong>

                        <span className="admin-sports-percentage">
                          {sport.percentage}%
                        </span>

                        <div className="admin-sports-progress">
                          <span
                            style={{
                              width: `${sport.percentage}%`,
                              backgroundColor: sport.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="admin-chart-footer">
              <span>Most booked sport</span>
              <strong>{mostBookedSport}</strong>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
