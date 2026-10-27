import { UserProfile } from "@clerk/nextjs";

export default function User_Profile() {
  return (
    <section>
      <h1 className="user-title">Profile</h1>
      <UserProfile routing="hash" />
    </section>
  );
}
