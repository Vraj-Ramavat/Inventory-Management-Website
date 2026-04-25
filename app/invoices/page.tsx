import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import InvoicesPage from "@/components/Pages/InvoicesPage";
import { getInvoicesForUser } from "@/lib/server/invoices-data";

/**
 * Invoices route — server component.
 * If user is not logged in, redirect to login.
 * Admin/User/Supplier: invoices they created.
 */
export default async function InvoicesRoute() {
  const user = await getSession();
  if (!user) {
    redirect("/login");
  }
  const initialInvoices = await getInvoicesForUser(user.id);
  return <InvoicesPage initialInvoices={initialInvoices} userRole={user.role ?? undefined} />;
}
