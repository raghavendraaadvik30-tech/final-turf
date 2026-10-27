import { SignUp } from "@clerk/nextjs";
import AuthShell from "./AuthShell";
import { clerkAppearance } from "../clerkAppearance";

export default function Register() {
  return (
    <AuthShell>
      <SignUp
        appearance={clerkAppearance}
        routing="path"
        path="/sign-up"
        signInUrl="/sign-in"
        forceRedirectUrl="/dashboard"
      />
    </AuthShell>
  );
}
