import { redirect } from "next/navigation";

/**
 * Admin hub entry — redirect to User Management.
 */
export default function AdminDashboardPage() {
  redirect("/admin/user-management");
}
