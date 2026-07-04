import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tara — Future City Receptionist",
  description:
    "A privacy-first AI receptionist for Future City Telangana with voice assistance and optional visitor recognition.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
