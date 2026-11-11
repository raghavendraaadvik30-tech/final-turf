import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/server/db/pool";

/**
 * @swagger
 * /api/webhooks/clerk:
 *   post:
 *     summary: Clerk authentication webhook handler (user.created, user.updated, user.deleted)
 *     tags: [Webhooks]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200: { description: Webhook processed successfully }
 *       400: { description: Webhook signature verification failed }
 */
export async function POST(req: NextRequest) {
  try {
    // Verify that the request genuinely came from Clerk
    const event = await verifyWebhook(req);

    const { type, data } = event;

    switch (type) {
      case "user.created": {
        await pool.query(
          `INSERT INTO users (clerk_id)
           VALUES ($1)
           ON CONFLICT (clerk_id) DO NOTHING`,
          [data.id]
        );

        break;
      }

      case "user.updated": {
        // The current users table only stores clerk_id.
        // No additional profile fields need updating.
        break;
      }

      case "user.deleted": {
        // Do not automatically delete the database record.
        // Users may have related turf bookings and other records.
        // Preserve the record until a safe deletion strategy is implemented.
        break;
      }

      default: {
        return NextResponse.json({
          success: true,
          message: "Event ignored",
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Clerk ${type} webhook processed successfully`,
    });
  } catch (error) {
    console.error("Clerk webhook verification or processing failed:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Webhook processing failed",
      },
      { status: 400 }
    );
  }
}

