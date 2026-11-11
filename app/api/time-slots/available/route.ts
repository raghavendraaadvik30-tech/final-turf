import { NextRequest } from "next/server";
import { GET as getPublicSlots } from "@/app/api/public/slots/route";

/**
 * @swagger
 * /api/time-slots/available:
 *   get:
 *     summary: Get available time slots for booking (delegates to public slots)
 *     tags: [Time Slots]
 *     parameters:
 *       - { in: query, name: date, schema: { type: string, format: date }, description: YYYY-MM-DD }
 *       - { in: query, name: sport_id, schema: { type: integer } }
 *       - { in: query, name: court_id, schema: { type: integer } }
 *     responses:
 *       200: { description: Available slots fetched successfully }
 */
export async function GET(req: NextRequest) {
  return getPublicSlots(req);
}

