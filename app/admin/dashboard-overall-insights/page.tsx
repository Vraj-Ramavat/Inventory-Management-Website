import { redirect } from "next/navigation";

/**
 * Legacy admin dashboard route. Redirect to User Management.
 */
export default async function StoreDashboardPage() {
  redirect("/admin/user-management");
}
