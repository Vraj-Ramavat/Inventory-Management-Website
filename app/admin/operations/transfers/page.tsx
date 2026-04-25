"use client";

import React, { useState, useEffect } from "react";
import { PageContentWrapper } from "@/components/shared";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function TransfersPage() {
  const { toast } = useToast();
  const [transfers, setTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const trfRes = await fetch("/api/operations/transfers");
      const trfData = await trfRes.json();

      setTransfers(Array.isArray(trfData) ? trfData : []);

      if (!trfRes.ok) {
        const message =
          trfData && typeof trfData === "object" && "error" in trfData
            ? String((trfData as { error?: unknown }).error ?? "")
            : "Failed to fetch transfers";
        toast({
          title: "Error",
          description: message,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error(error);
      setTransfers([]);
      toast({
        title: "Error",
        description: "Failed to load transfer data.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContentWrapper>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Internal Transfers</h1>
        <p className="text-muted-foreground">Transfer history for site and warehouse stock movements.</p>
      </div>

      <div>
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/50 border-b">
              <h2 className="text-lg font-semibold">Transfer History</h2>
            </div>
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">From</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">To</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Qty</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Remark</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-4 text-center text-sm">Loading...</td></tr>
                ) : transfers.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-4 text-center text-sm">No transfers found.</td></tr>
                ) : transfers.map((t) => (
                  <tr key={t.id} className="text-sm hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">{format(new Date(t.createdAt), "MMM d, HH:mm")}</td>
                    <td className="px-4 py-3">{t.product?.name ?? t.productId.slice(-6)}</td>
                    <td className="px-4 py-3">{t.fromLocation ?? t.fromWarehouse?.name ?? "-"}</td>
                    <td className="px-4 py-3">{t.toLocation ?? t.toWarehouse?.name ?? "-"}</td>
                    <td className="px-4 py-3 font-semibold">{t.quantity.toString()}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[320px]">
                      {t.remark ?? t.notes ?? "Shifted between locations"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>
    </PageContentWrapper>
  );
}
