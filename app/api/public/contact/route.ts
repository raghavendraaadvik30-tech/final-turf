import { NextResponse } from "next/server";
import { findPublicContact } from "@/server/modules/public-contact/public-contact.repository";

// GET /api/public/contact  (public, no login)
export async function GET() {
  try {
    const contact = await findPublicContact();
    return NextResponse.json({ success: true, data: contact });
  } catch (error) {
    console.error("Public contact error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load contact details" },
      { status: 500 }
    );
  }
}
