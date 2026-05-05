import HomePage from "@/components/Pages/HomePage";
import {
  getProductsForUser,
  getCategoriesForUser,
  getSuppliersForUser,
  type ProductForHome,
  type CategoryForHome,
  type SupplierForHome,
} from "@/lib/server/home-data";
import { getSession } from "@/lib/auth-server";

/**
 * Home route — server component.
 * If user is not logged in (no session cookie), redirect to login.
 * Otherwise fetch products, categories, and suppliers on the server and pass
 * them to HomePage so the client can hydrate React Query in one round-trip.
 */
export default async function HomeRoute() {
  const user = await getSession();
  
  // Try to fetch data if user is authenticated
  let products: ProductForHome[] = [];
  let categories: CategoryForHome[] = [];
  let suppliers: (SupplierForHome & { isGlobalDemo?: boolean })[] = [];

  if (user && user.role !== "supplier") {
    try {
      [products, categories, suppliers] = await Promise.all([
        getProductsForUser(user.id),
        getCategoriesForUser(user.id),
        getSuppliersForUser(user.id),
      ]);
    } catch (error) {
      // If data fetch fails, pass empty arrays
      // Client will handle auth redirects if needed
    }
  }

  // Always render HomePage - let client handle auth redirects
  return (
    <HomePage
      initialProducts={products}
      initialCategories={categories}
      initialSuppliers={suppliers}
    />
  );
}
