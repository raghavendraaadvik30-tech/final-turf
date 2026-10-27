export default function User_BookingDetails({ bookingId }: { bookingId: string }) {
  return (
    <section>
      <h1 className="user-title">Booking #{bookingId}</h1>
      <p className="user-sub">Booking details will come here.</p>
    </section>
  );
}
