import { AuthForm } from "@/components/auth-form";
import { PageHeader } from "@/components/page-header";
import { authConfigured, databaseConfigured } from "@/lib/db";

export const metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <>
      <PageHeader
        eyebrow="Access"
        title="Sign in"
        description="Sign in to view saved scan reports. New accounts can be created here when authentication is configured."
      />
      <AuthForm databaseReady={databaseConfigured()} authReady={authConfigured()} />
    </>
  );
}
