import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Settings } from "@/components/Settings";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/");
  const { id, name, email, image } = session.user;
  return (
    <>
      <Navbar user={{ name, email, image }} />
      <Settings account={{ id, name, email }} />
    </>
  );
}
