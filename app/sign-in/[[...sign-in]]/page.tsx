import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <div style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: "160px 16px 80px" }}>
      <Suspense>
        {/* Without a ?redirect_url (e.g. "Client login" in the footer), land on /account, which sends
            admins to their albums and clients to their gallery.
            withSignUp: every client is new to Clerk, and they are told to "sign in with the email you
            booked with". An email Clerk doesn't know yet carries straight on into creating the account
            (same emailed code), instead of "Couldn't find your account". */}
        <SignIn withSignUp fallbackRedirectUrl="/account" signUpFallbackRedirectUrl="/account" />
      </Suspense>
    </div>
  );
}
