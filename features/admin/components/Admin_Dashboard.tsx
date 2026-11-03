
"use client";

import {
  Users,
  CalendarCheck,
  Clock3,
  IndianRupee,
  CreditCard,
  TrendingUp,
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

import "../admin.css";

const stats = [
  {
    label: "TOTAL USERS",
    value: "1,248",
    icon: Users,
  },
  {
    label: "TOTAL BOOKINGS",
    value: "428",
    icon: CalendarCheck,
  },
  {
    label: "BOOKED TIME SLOTS",
    value: "856",
    icon: Clock3,
  },
  {
    label: "TOTAL REVENUE",
    value: "₹4,28,500",
    icon: IndianRupee,
  },
  {
    label: "PENDING PAYMENTS",
    value: "₹12,300",
    icon: CreditCard,
  },
];

const bookingData = [
  { date: "20 Oct", cricket: 17, football: 32 },
  { date: "21 Oct", cricket: 14, football: 26 },
  { date: "22 Oct", cricket: 22, football: 38 },
  { date: "23 Oct", cricket: 30, football: 46 },
  { date: "24 Oct", cricket: 29, football: 57 },
  { date: "25 Oct", cricket: 42, football: 64 },
  { date: "26 Oct", cricket: 37, football: 58 },
];

const sportData = [
  {
    name: "Cricket",
    value: 256,
    color: "#58A900",
  },
  {
    name: "Football",
    value: 172,
    color: "#A8E600",
  },
];

const totalSportsBookings = sportData.reduce(
  (total, sport) => total + sport.value,
  0
);

export default function Admin_Dashboard() {
  return (
    <main className="admin-dashboard">
      <div className="admin-dashboard__inner">

        {/* Dashboard Heading */}
        <section className="admin-dashboard__heading">
          <div>
            <h1>Dashboard</h1>
            <p>
              Overview of your turf bookings and performance
            </p>
          </div>

          <div className="admin-dashboard__date">
            <CalendarCheck size={19} />
            <span>Booking Analytics</span>
          </div>
        </section>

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
                  <h2>{stat.value}</h2>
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
                      name === "cricket" ? "Cricket" : "Football",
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
                {bookingData.reduce(
                  (sum, day) => sum + day.cricket + day.football,
                  0
                )}{" "}
                bookings across 7 days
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
                      data={sportData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="63%"
                      outerRadius="88%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {sportData.map((sport) => (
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
                      formatter={(value) => [
                        `${value} bookings`,
                        "Bookings",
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
                {sportData.map((sport) => {
                  const percentage = Math.round(
                    (sport.value / totalSportsBookings) * 100
                  );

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
                        {percentage}%
                      </span>

                      <div className="admin-sports-progress">
                        <span
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: sport.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-chart-footer">
              <span>Most booked sport</span>
              <strong>Cricket</strong>
            </div>
          </article>

        </section>
      </div>
    </main>
  );
}
