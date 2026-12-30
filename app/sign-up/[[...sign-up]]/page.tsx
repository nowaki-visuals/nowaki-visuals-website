import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <div style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: "160px 16px 80px" }}>
      <Suspense>
        {/* Without a ?redirect_url (e.g. "Client login" in the footer), land on /account, which sends
            admins to their albums and clients to their gallery. */}
        <SignUp fallbackRedirectUrl="/account" />
      </Suspense>
    </div>
  );
}
