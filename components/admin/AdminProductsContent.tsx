"use client";

import React, { useLayoutEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ProductList from "@/components/products/ProductList";
import { PageContentWrapper } from "@/components/shared";
import FloatingActionButtons from "@/components/shared/FloatingActionButtons";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/queries";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts";
import { queryKeys } from "@/lib/react-query";
import { FileSpreadsheet } from "lucide-react";
import type { ProductForHome } from "@/lib/server/home-data";

export type AdminProductsContentProps = {
  initialProducts?: ProductForHome[];
};

/**
 * Admin products section — same content as /products but inside admin layout (no Navbar).
 */
export default function AdminProductsContent({
  initialProducts,
}: AdminProductsContentProps = {}) {
  const queryClient = useQueryClient();
  const { data: allProducts = [] } = useProducts();
  const { user } = useAuth();
  const { toast } = useToast();

  useLayoutEffect(() => {
    if (initialProducts != null) {
      queryClient.setQueryData(queryKeys.products.lists(), initialProducts);
    }
  }, [queryClient, initialProducts]);

  const downloadProductReport = async () => {
    try {
      const response = await fetch("/api/admin/products/reports", {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        throw new Error(errorBody?.error ?? "Failed to generate report");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `product-usage-report-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      toast({
        title: "Report Downloaded",
        description: "Product usage report exported to Excel.",
      });
    } catch (error: any) {
      toast({
        title: "Export Failed",
        description: error?.message ?? "Unable to export product report.",
        variant: "destructive",
      });
    }
  };

  return (
    <PageContentWrapper>
      <div className="mb-4 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Product Reports</h2>
            <p className="text-sm text-muted-foreground">
              Export purchased, used, revenue, order, and usage-location data to Excel.
            </p>
          </div>
          <Button onClick={downloadProductReport} className="gap-2 self-start sm:self-auto">
            <FileSpreadsheet className="h-4 w-4" />
            Download Excel Report
          </Button>
        </div>
      </div>
      <ProductList />
      <FloatingActionButtons
        variant="products"
        allProducts={allProducts}
        userId={user?.id || ""}
      />
    </PageContentWrapper>
  );
}
