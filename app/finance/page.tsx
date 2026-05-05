import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import { getFinancePortalData } from "@/lib/server/finance-portal-data";
import FinancePortalPage from "@/components/Pages/FinancePortalPage";

export default async function FinancePortalRoute() {
  const user = await getSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "finance") {
    redirect("/");
  }

  const initialData = await getFinancePortalData();
  return <FinancePortalPage initialData={initialData} minifiedView />;
}
