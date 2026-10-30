
"use client";
import Admin_QuickActions from "@/features/admin/components/Admin_Reports";
import { useState } from "react";
import {
  Users,
  MapPin,
  CalendarCheck,
  Clock3,
  IndianRupee,
  CreditCard,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Area,
  AreaChart,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import "../admin.css";

const stats = [
  {
    label: "TOTAL USERS",
    value: "1,248",
    description: "+342 logged in this week",
    icon: Users,
    positive: true,
  },
  {
    label: "ACTIVE VENUES",
    value: "6",
    description: "12 turf grounds",
    icon: MapPin,
  },
  {
    label: "TOTAL BOOKINGS",
    value: "428",
    description: "+12% this month",
    icon: CalendarCheck,
    positive: true,
  },
  {
    label: "BOOKED TIME SLOTS",
    value: "856",
    description: "Out of 1,200 slots",
    icon: Clock3,
  },
  {
    label: "TOTAL REVENUE",
    value: "₹4,28,500",
    description: "+18% this month",
    icon: IndianRupee,
    positive: true,
  },
  {
    label: "PENDING PAYMENTS",
    value: "₹12,300",
    description: "8 bookings",
    icon: CreditCard,
  },
];

const bookingData = [
  { date: "20 Oct", football: 32, cricket: 17 },
  { date: "21 Oct", football: 26, cricket: 14 },
  { date: "22 Oct", football: 38, cricket: 22 },
  { date: "23 Oct", football: 46, cricket: 30 },
  { date: "24 Oct", football: 57, cricket: 29 },
  { date: "25 Oct", football: 64, cricket: 42 },
  { date: "26 Oct", football: 58, cricket: 37 },
];

const sportData = [
  { name: "Cricket", value: 256, color: "#c4ff40" },
  { name: "Football", value: 172, color: "#278bff" },
];

type RangeOption = "Last 7 Days" | "Last 30 Days" | "This Year";

export default function Admin_Dashboard() {
  const [range, setRange] = useState<RangeOption>("Last 7 Days");

  return (
    <main className="admin-dashboard">
      <div className="admin-dashboard__inner">
        <section className="admin-dashboard__heading">
          <h1>Dashboard</h1>
          <p>Real-time overview of your turf bookings and performance</p>
        </section>

        <section
          className="admin-dashboard__stats"
          aria-label="Dashboard statistics"
        >
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <article className="admin-stat-card" key={stat.label}>
                <div className="admin-stat-card__content">
                  <p>{stat.label}</p>
                  <h2>{stat.value}</h2>
                  <span className={stat.positive ? "positive" : ""}>
                    {stat.description}
                  </span>
                </div>

                <div className="admin-stat-card__icon">
                  <Icon size={25} strokeWidth={2.2} />
                </div>
              </article>
            );
          })}
        </section>

        <section className="admin-dashboard__charts">
          <article className="admin-chart-card admin-chart-card--trend">
            <div className="admin-chart-card__header">
              <h2>Bookings Trend</h2>

              <div className="admin-chart-card__controls">
                <span className="admin-chart-legend">
                  <i className="legend-dot legend-dot--football" />
                  Football
                </span>

                <span className="admin-chart-legend">
                  <i className="legend-dot legend-dot--cricket" />
                  Cricket
                </span>

                <select
                  aria-label="Booking chart date range"
                  value={range}
                  onChange={(event) =>
                    setRange(event.target.value as RangeOption)
                  }
                >
                  <option>Last 7 Days</option>
                  <option>Last 30 Days</option>
                  <option>This Year</option>
                </select>
              </div>
            </div>

            <div className="admin-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={bookingData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="footballGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#c4ff40"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="#c4ff40"
                        stopOpacity={0.02}
                      />
                    </linearGradient>

                    <linearGradient
                      id="cricketGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#278bff"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="100%"
                        stopColor="#278bff"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke="rgba(160, 190, 175, 0.12)"
                    strokeDasharray="3 3"
                  />

                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#d0dad3", fontSize: 12 }}
                    axisLine={{ stroke: "#29443a" }}
                    tickLine={false}
                  />

                  <YAxis
                    domain={[0, 80]}
                    ticks={[0, 20, 40, 60, 80]}
                    tick={{ fill: "#b9c8bf", fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />

                  <Tooltip
                    contentStyle={{
                      background: "#071b14",
                      border: "1px solid #284b35",
                      borderRadius: 8,
                      color: "#fff",
                    }}
                    labelStyle={{ color: "#c4ff40" }}
                  />

                  <Area
                    type="monotone"
                    dataKey="football"
                    stroke="#c4ff40"
                    strokeWidth={3}
                    fill="url(#footballGradient)"
                    dot={{
                      r: 4,
                      fill: "#c4ff40",
                      stroke: "#c4ff40",
                    }}
                    activeDot={{ r: 6 }}
                  />

                  <Area
                    type="monotone"
                    dataKey="cricket"
                    stroke="#278bff"
                    strokeWidth={3}
                    fill="url(#cricketGradient)"
                    dot={{
                      r: 4,
                      fill: "#278bff",
                      stroke: "#278bff",
                    }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="admin-chart-card admin-chart-card--sports">
            <h2>Sports Wise Bookings</h2>

            <div className="admin-sports-chart">
              <div className="admin-donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={sportData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="63%"
                      outerRadius="90%"
                      paddingAngle={0}
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                    >
                      {sportData.map((sport) => (
                        <Cell key={sport.name} fill={sport.color} />
                      ))}
                    </Pie>

                    <Tooltip
                      contentStyle={{
                        background: "#071b14",
                        border: "1px solid #284b35",
                        borderRadius: 8,
                        color: "#fff",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="admin-donut__center">
                  <strong>428</strong>
                  <span>Bookings</span>
                </div>
              </div>

              <div className="admin-sports-legend">
                {sportData.map((sport) => (
                  <div className="admin-sports-legend__item" key={sport.name}>
                    <i style={{ backgroundColor: sport.color }} />
                    <span>{sport.name}</span>
                    <strong>
                      {sport.value} ({Math.round((sport.value / 428) * 100)}%)
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
