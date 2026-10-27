import { Suspense } from "react";
import User_BookingDetails from "@/features/user/components/User_BookingDetails";

async function Details({ params }: { params: Promise<{ bookingId: string }> }) {
  const { bookingId } = await params;
  return <User_BookingDetails bookingId={bookingId} />;
}

export default function Page({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <Details params={params} />
    </Suspense>
  );
}
