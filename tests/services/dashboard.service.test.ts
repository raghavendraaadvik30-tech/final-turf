import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  repo: {
    getTotalUsers: vi.fn(),
    getKpis: vi.fn(),
    getDailyBookings: vi.fn(),
    getSportsBookings: vi.fn(),
  },
}));

vi.mock("@/server/modules/dashboard/dashboard.repository", () => ({ dashboardRepository: m.repo }));

import { dashboardService } from "@/server/modules/dashboard/dashboard.service";

const kpis = {
  total_bookings: 7,
  booked_time_slots: 7,
  total_revenue: 8400,
  pending_payments: 2,
};

beforeEach(() => {
  vi.resetAllMocks();
  m.repo.getTotalUsers.mockResolvedValue(42);
  m.repo.getKpis.mockResolvedValue(kpis);
  m.repo.getDailyBookings.mockResolvedValue([]);
  m.repo.getSportsBookings.mockResolvedValue([]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("dashboardService.getDashboardData", () => {
  it("returns KPIs including total_users", async () => {
    const data = await dashboardService.getDashboardData({ from: "2026-12-01", to: "2026-12-03" });
    expect(data.kpis).toEqual({ total_users: 42, ...kpis });
    expect(m.repo.getKpis).toHaveBeenCalledWith("2026-12-01", "2026-12-03");
  });

  it("fills every date in the range, with zeros for days without bookings", async () => {
    const data = await dashboardService.getDashboardData({ from: "2026-12-30", to: "2027-01-02" });
    expect(data.daily_bookings.map((d) => d.raw_date)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(data.daily_bookings[0]).toEqual({
      date: "30 Dec",
      raw_date: "2026-12-30",
      cricket: 0,
      football: 0,
      total: 0,
    });
    expect(data.date_range).toEqual({
      from: "2026-12-30",
      to: "2027-01-02",
      label: "Dec 30, 2026 – Jan 2, 2027",
      days_count: 4,
    });
  });

  it("handles a leap day", async () => {
    const data = await dashboardService.getDashboardData({ from: "2028-02-28", to: "2028-03-01" });
    expect(data.daily_bookings.map((d) => d.raw_date)).toEqual([
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
    ]);
  });

  it("handles a single-day range", async () => {
    const data = await dashboardService.getDashboardData({ from: "2026-12-01", to: "2026-12-01" });
    expect(data.date_range.days_count).toBe(1);
  });

  it("groups daily rows by sport (case-insensitive, substring) and counts totals", async () => {
    m.repo.getDailyBookings.mockResolvedValue([
      { booking_date: "2026-12-01", sport_name: "Cricket", booking_count: "3" },
      { booking_date: "2026-12-01", sport_name: "Football", booking_count: 2 },
      { booking_date: "2026-12-01", sport_name: "Box CRICKET", booking_count: "1" },
      { booking_date: "2026-12-02", sport_name: "Badminton", booking_count: "4" },
    ]);
    const data = await dashboardService.getDashboardData({ from: "2026-12-01", to: "2026-12-02" });
    expect(data.daily_bookings[0]).toMatchObject({ cricket: 4, football: 2, total: 6 });
    // Other sports count toward the total only
    expect(data.daily_bookings[1]).toMatchObject({ cricket: 0, football: 0, total: 4 });
  });

  it("ignores daily rows outside the range without crashing the chart", async () => {
    m.repo.getDailyBookings.mockResolvedValue([
      { booking_date: "2026-11-01", sport_name: "Cricket", booking_count: "9" },
    ]);
    const data = await dashboardService.getDashboardData({ from: "2026-12-01", to: "2026-12-01" });
    expect(data.daily_bookings).toHaveLength(1);
    expect(data.daily_bookings[0].total).toBe(0);
  });

  describe("sports breakdown", () => {
    it("computes percentage, colors, total and most booked sport", async () => {
      m.repo.getSportsBookings.mockResolvedValue([
        { sport_name: "Cricket", booking_count: "6" },
        { sport_name: "Football", booking_count: "3" },
        { sport_name: "Badminton", booking_count: "1" },
      ]);
      const { sports_bookings } = await dashboardService.getDashboardData({
        from: "2026-12-01",
        to: "2026-12-07",
      });
      expect(sports_bookings.total).toBe(10);
      expect(sports_bookings.most_booked_sport).toBe("Cricket");
      expect(sports_bookings.items).toEqual([
        { name: "Cricket", value: 6, percentage: 60, color: "#58A900" },
        { name: "Football", value: 3, percentage: 30, color: "#A8E600" },
        // Falls back to the palette, index 2
        { name: "Badminton", value: 1, percentage: 10, color: "#10B981" },
      ]);
    });

    it("picks the highest count even when it is not first", async () => {
      m.repo.getSportsBookings.mockResolvedValue([
        { sport_name: "Cricket", booking_count: "1" },
        { sport_name: "Football", booking_count: "5" },
      ]);
      const { sports_bookings } = await dashboardService.getDashboardData({
        from: "2026-12-01",
        to: "2026-12-07",
      });
      expect(sports_bookings.most_booked_sport).toBe("Football");
    });

    it("with no bookings: percentages are 0 and most booked falls back to the first sport", async () => {
      m.repo.getSportsBookings.mockResolvedValue([
        { sport_name: "Cricket", booking_count: "0" },
        { sport_name: "Football", booking_count: "0" },
      ]);
      const { sports_bookings } = await dashboardService.getDashboardData({
        from: "2026-12-01",
        to: "2026-12-07",
      });
      expect(sports_bookings.items.map((i) => i.percentage)).toEqual([0, 0]);
      expect(sports_bookings.most_booked_sport).toBe("Cricket");
    });

    it("with no sports at all: most booked is 'None'", async () => {
      const { sports_bookings } = await dashboardService.getDashboardData({
        from: "2026-12-01",
        to: "2026-12-07",
      });
      expect(sports_bookings).toEqual({ items: [], total: 0, most_booked_sport: "None" });
    });

    it("wraps the fallback palette after 7 non-standard sports", async () => {
      m.repo.getSportsBookings.mockResolvedValue(
        Array.from({ length: 8 }, (_, i) => ({ sport_name: `Sport${i}`, booking_count: "1" })),
      );
      const { sports_bookings } = await dashboardService.getDashboardData({
        from: "2026-12-01",
        to: "2026-12-07",
      });
      expect(sports_bookings.items[7].color).toBe(sports_bookings.items[0].color);
    });
  });

  describe("default date range (Asia/Kolkata)", () => {
    it("defaults to the last 7 days ending today", async () => {
      vi.setSystemTime(new Date("2026-11-28T06:00:00Z"));
      const data = await dashboardService.getDashboardData({});
      expect(data.date_range.from).toBe("2026-11-22");
      expect(data.date_range.to).toBe("2026-11-28");
      expect(data.date_range.days_count).toBe(7);
    });

    it("uses the IST date, not the UTC date, near midnight", async () => {
      // 20:00 UTC on 28 Nov = 01:30 IST on 29 Nov
      vi.setSystemTime(new Date("2026-11-28T20:00:00Z"));
      const data = await dashboardService.getDashboardData({});
      expect(data.date_range.to).toBe("2026-11-29");
    });

    it("respects a provided 'from' with a default 'to'", async () => {
      vi.setSystemTime(new Date("2026-11-28T06:00:00Z"));
      const data = await dashboardService.getDashboardData({ from: "2026-11-26" });
      expect(data.date_range).toMatchObject({ from: "2026-11-26", to: "2026-11-28", days_count: 3 });
    });
  });
});
