import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import OrdersPage from "@/components/Pages/OrdersPage";
import { getOrdersForUser } from "@/lib/server/orders-data";

/**
 * Orders route — server component.
 * If user is not logged in, redirect to login. Otherwise fetch orders on the server
 * and pass to OrdersPage so the client can hydrate React Query in one round-trip.
 * Supplier: orders that contain their products. Admin/User: orders they created.
 */
export default async function OrdersRoute() {
  const user = await getSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "supplier") {
    redirect("/supplier");
  }
  let initialOrders;
  initialOrders = await getOrdersForUser(user.id);
  return (
    <OrdersPage initialOrders={initialOrders} userRole={user.role ?? undefined} />
  );
}
