// Shape of a blocked slot as returned by our API.
// blocked_slot_id is BIGINT -> number. blocked_date is a plain "YYYY-MM-DD" string.
// Times are "HH:MM" strings. created_by is the admin's user_id (null if that user was removed).
export interface BlockedSlot {
  blocked_slot_id: number;
  turf_id: string;
  blocked_date: string;
  start_time: string;
  end_time: string;
  reason: string | null;
  is_blocked: boolean;
  created_by: number | null;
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

// Response data of GET /api/blocked-slots
export interface PaginatedBlockedSlots {
  blocked_slots: BlockedSlot[];
  pagination: PaginationMeta;
}

