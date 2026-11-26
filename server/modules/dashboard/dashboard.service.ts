import { dashboardRepository } from "./dashboard.repository";
import type { DashboardQuery } from "./dashboard.schema";
import type {
  AdminDashboardData,
  DailyBookingItem,
  SportBookingItem,
} from "./dashboard.types";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const SPORT_COLORS: Record<string, string> = {
  cricket: "#58A900",
  football: "#A8E600",
};

const FALLBACK_PALETTE = [
  "#58A900",
  "#A8E600",
  "#10B981",
  "#3B82F6",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
];

function parseYmdUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatYmdUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatChartDate(ymd: string): string {
  const d = parseYmdUtc(ymd);
  const day = d.getUTCDate();
  const month = MONTH_NAMES[d.getUTCMonth()];
  return `${day} ${month}`;
}

function formatRangeLabel(fromYmd: string, toYmd: string): string {
  const fromD = parseYmdUtc(fromYmd);
  const toD = parseYmdUtc(toYmd);
  const fromMonth = MONTH_NAMES[fromD.getUTCMonth()];
  const toMonth = MONTH_NAMES[toD.getUTCMonth()];
  return `${fromMonth} ${fromD.getUTCDate()}, ${fromD.getUTCFullYear()} – ${toMonth} ${toD.getUTCDate()}, ${toD.getUTCFullYear()}`;
}

function generateDateList(fromYmd: string, toYmd: string): string[] {
  const dates: string[] = [];
  const current = parseYmdUtc(fromYmd);
  const end = parseYmdUtc(toYmd);

  while (current <= end) {
    dates.push(formatYmdUtc(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

export const dashboardService = {
  async getDashboardData(query: DashboardQuery): Promise<AdminDashboardData> {
    const defaultTo = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    // Default to last 7 days (today - 6 days through today)
    const defaultFromDate = parseYmdUtc(defaultTo);
    defaultFromDate.setUTCDate(defaultFromDate.getUTCDate() - 6);
    const defaultFrom = formatYmdUtc(defaultFromDate);

    const from = query.from || defaultFrom;
    const to = query.to || defaultTo;

    // Parallel query execution for optimal performance
    const [totalUsers, kpiMetrics, dailyRows, sportRows] = await Promise.all([
      dashboardRepository.getTotalUsers(),
      dashboardRepository.getKpis(from, to),
      dashboardRepository.getDailyBookings(from, to),
      dashboardRepository.getSportsBookings(from, to),
    ]);

    // 1. Fill in all dates in the selected range for continuous chart rendering
    const allDatesInRange = generateDateList(from, to);
    const dailyMap = new Map<string, { cricket: number; football: number; total: number }>();

    for (const d of allDatesInRange) {
      dailyMap.set(d, { cricket: 0, football: 0, total: 0 });
    }

    for (const row of dailyRows) {
      const entry = dailyMap.get(row.booking_date) || { cricket: 0, football: 0, total: 0 };
      const sportLower = row.sport_name.toLowerCase();
      const count = Number(row.booking_count);

      if (sportLower.includes("cricket")) {
        entry.cricket += count;
      } else if (sportLower.includes("football")) {
        entry.football += count;
      }
      entry.total += count;
      dailyMap.set(row.booking_date, entry);
    }

    const dailyBookings: DailyBookingItem[] = allDatesInRange.map((dateStr) => {
      const data = dailyMap.get(dateStr) || { cricket: 0, football: 0, total: 0 };
      return {
        date: formatChartDate(dateStr),
        raw_date: dateStr,
        cricket: data.cricket,
        football: data.football,
        total: data.total,
      };
    });

    // 2. Process sports-wise bookings
    const totalSportsBookings = sportRows.reduce(
      (sum, item) => sum + Number(item.booking_count),
      0
    );

    let mostBookedSport = "None";
    let maxCount = -1;

    const sportsItems: SportBookingItem[] = sportRows.map((row, index) => {
      const count = Number(row.booking_count);
      const name = row.sport_name;
      const lowerName = name.toLowerCase();

      if (count > maxCount && count > 0) {
        maxCount = count;
        mostBookedSport = name;
      }

      const color =
        SPORT_COLORS[lowerName] ||
        FALLBACK_PALETTE[index % FALLBACK_PALETTE.length];

      const percentage =
        totalSportsBookings > 0
          ? Math.round((count / totalSportsBookings) * 100)
          : 0;

      return {
        name,
        value: count,
        percentage,
        color,
      };
    });

    if (mostBookedSport === "None" && sportsItems.length > 0) {
      mostBookedSport = sportsItems[0].name;
    }

    const daysCount = allDatesInRange.length;
    const label = formatRangeLabel(from, to);

    return {
      kpis: {
        total_users: totalUsers,
        total_bookings: kpiMetrics.total_bookings,
        booked_time_slots: kpiMetrics.booked_time_slots,
        total_revenue: kpiMetrics.total_revenue,
        pending_payments: kpiMetrics.pending_payments,
      },
      daily_bookings: dailyBookings,
      sports_bookings: {
        items: sportsItems,
        total: totalSportsBookings,
        most_booked_sport: mostBookedSport,
      },
      date_range: {
        from,
        to,
        label,
        days_count: daysCount,
      },
    };
  },
};

