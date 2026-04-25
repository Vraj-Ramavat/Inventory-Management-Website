import { getSession } from "@/lib/auth-server";
import AdminMyActivityContent from "@/components/admin/AdminMyActivityContent";
import { redirect } from "next/navigation";

/**
 * My Activity — self-only dashboard (orders, products, metrics as store owner).
 * Layout from app/admin/layout.tsx.
 */
export default async function MyActivityPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");
  return <AdminMyActivityContent />;
}
