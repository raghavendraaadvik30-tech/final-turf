import { NextRequest } from "next/server";
import { GET as getPublicSlots } from "@/app/api/public/slots/route";

export async function GET(req: NextRequest) {
  return getPublicSlots(req);
}

