
import User_Invoice from "@/features/user/components/User_Invoice";

export default async function InvoicePage({
    params,
}: {
    params: Promise<{ bookingId: string }>;
}) {
    const { bookingId } = await params;

    return <User_Invoice bookingId={bookingId} />;
}
