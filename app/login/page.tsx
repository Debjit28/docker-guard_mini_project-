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
        eyebrow="Access control"
        title="Sign in"
        description="Create the first account or sign in to view real scan reports. Demo mode stays available without login when no database is configured."
      />
      <AuthForm databaseReady={databaseConfigured()} authReady={authConfigured()} />
    </>
  );
}
