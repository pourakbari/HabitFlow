import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "HabitFlow — Build your better days",
  description: "A calm, beautifully focused space to build habits and make progress.",
  applicationName: "HabitFlow",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}