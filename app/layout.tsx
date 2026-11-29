import type { Metadata } from "next";
import { AuthControls } from "@/components/auth-controls";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DockerGuard | Container Security Reports",
    template: "%s | DockerGuard",
  },
  description: "Dockerfile analysis and container image vulnerability reports.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-b border-slate-800 px-4 py-2 lg:hidden">
              <AuthControls />
            </div>
            <div className="hidden h-14 items-center justify-end border-b border-slate-800 px-6 lg:flex">
              <AuthControls />
            </div>

            <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>

            <footer className="border-t border-slate-800 px-6 py-4 text-center text-xs text-slate-600">
              DockerGuard · Real and sample reports are labelled separately
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
