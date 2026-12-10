import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignUpPage() {
  return (
    <div style={{ display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", padding: "160px 16px 80px" }}>
      <Suspense>
        <SignUp />
      </Suspense>
    </div>
  );
}
