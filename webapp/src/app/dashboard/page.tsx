import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { auth } from "@/lib/auth";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/");
  const { name, email, image } = session.user;
  return <Dashboard user={{ name, email, image }} />;
}
