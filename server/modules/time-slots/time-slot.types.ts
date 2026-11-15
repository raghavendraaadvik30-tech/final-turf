import type { CourtType } from "@/server/modules/courts/court.types";

export interface TimeSlot {
  slot_id: number;
  court_id: number;
  court_type?: CourtType;
  sport_id?: number;
  sport_name?: string;
  slot_date: string; // "YYYY-MM-DD"
  start_time: string; // "HH:MM"
  end_time: string; // "HH:MM"
  amount: number;
  is_available: boolean;
  blocked_reason: string | null;
  is_booked?: boolean;
  is_conflict_unavailable?: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginatedTimeSlots {
  time_slots: TimeSlot[];
  pagination: PaginationMeta;
}

