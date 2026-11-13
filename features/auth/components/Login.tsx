import { SignIn } from "@clerk/nextjs";
import AuthShell from "./AuthShell";
import { clerkAppearance } from "../clerkAppearance";

export default function Login() {
  return (
    <AuthShell>
      <SignIn
        appearance={clerkAppearance}
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        fallbackRedirectUrl="/dashboard"
      />
    </AuthShell>
  );
}
