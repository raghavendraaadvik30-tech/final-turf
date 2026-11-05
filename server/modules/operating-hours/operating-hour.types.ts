// Shape of one operating-hours row as returned by our API.
// operating_hours_id is BIGINT -> number. Times are "HH:MM" strings.
// day_name is derived from day_of_week to make the UI easier.
export interface OperatingHour {
  operating_hours_id: number;
  turf_id: string;
  day_of_week: number; // 0 = Sunday ... 6 = Saturday
  day_name: string;
  opening_time: string;
  closing_time: string;
  is_open: boolean;
  created_at: string;
  updated_at: string;
}

// Pagination info sent with the list API
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

// Response data of GET /api/operating-hours
export interface PaginatedOperatingHours {
  operating_hours: OperatingHour[];
  pagination: PaginationMeta;
}

