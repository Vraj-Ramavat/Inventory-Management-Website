"use client";

import React, { useState, useEffect } from "react";
import { PageContentWrapper } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function AdjustmentsPage() {
  const { toast } = useToast();
  const [products, setProducts] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [criticalQueue, setCriticalQueue] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [physicalCount, setPhysicalCount] = useState("");
  const [reason, setReason] = useState("");
  const [cycleMode, setCycleMode] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [prodRes, whRes, adjRes, criticalRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/warehouses"),
        fetch("/api/operations/adjustments"),
        fetch("/api/operations/adjustments?criticalOnly=true"),
      ]);
      const productsData = await prodRes.json();
      const warehousesData = await whRes.json();
      const adjustmentsData = await adjRes.json();
      const criticalData = await criticalRes.json();

      setProducts(productsData);
      setWarehouses(warehousesData);
      setAdjustments(adjustmentsData);
      setCriticalQueue(criticalData.items || []);

      if (!selectedWarehouse && warehousesData.length > 0) {
        setSelectedWarehouse(warehousesData[0].id);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const selectCycleItem = (item: any) => {
    setSelectedProduct(item.id);
    setPhysicalCount(String(item.quantity ?? 0));
    setReason("cycle_count");
    setCycleMode(true);
    if (!selectedWarehouse && warehouses.length > 0) {
      setSelectedWarehouse(warehouses[0].id);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || !selectedWarehouse || !physicalCount) {
      toast({ title: "Error", description: "Please fill all required fields.", variant: "destructive" });
      return;
    }

    try {
      const res = await fetch("/api/operations/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct,
          warehouseId: selectedWarehouse,
          adjustedQty: parseInt(physicalCount),
          reason,
          mode: cycleMode ? "cycle_count" : "manual",
        }),
      });

      if (res.ok) {
        toast({ title: "Success", description: "Stock adjusted successfully." });
        setPhysicalCount("");
        setReason("");
        setCycleMode(false);
        fetchData();
      } else {
        const error = await res.json();
        toast({ title: "Error", description: error.error, variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to adjust stock.", variant: "destructive" });
    }
  };

  return (
    <PageContentWrapper>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Cycle Count & Adjustment</h1>
        <p className="text-muted-foreground">Reconcile critical SKUs and correct mismatches between recorded stock and physical count.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Adjustment Form */}
        <div className="lg:col-span-1">
          <div className="bg-card rounded-xl border shadow-sm p-6">
            <h2 className="text-lg font-semibold mb-4">Record Count</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm font-medium">Product</label>
                <Select onValueChange={setSelectedProduct} value={selectedProduct}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name} ({p.sku})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Warehouse</label>
                <Select onValueChange={setSelectedWarehouse} value={selectedWarehouse}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {warehouses.map((w) => (
                      <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="text-sm font-medium">Physical Count</label>
                <Input 
                  type="number" 
                  value={physicalCount} 
                  onChange={(e) => setPhysicalCount(e.target.value)} 
                  placeholder="Enter actual count"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Reason (Optional)</label>
                <Input 
                  value={reason} 
                  onChange={(e) => setReason(e.target.value)} 
                  placeholder="e.g. Damaged, Lost, Found"
                />
              </div>

              <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
                {cycleMode ? "Cycle count mode active." : "Manual adjustment mode."}
              </div>

              <Button type="submit" className="w-full">{cycleMode ? "Submit Cycle Count" : "Apply Adjustment"}</Button>
            </form>
          </div>
        </div>

        {/* Cycle Count Queue + Adjustment History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/50 border-b flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Critical Cycle Count Queue</h2>
                <p className="text-sm text-muted-foreground">Low-stock and out-of-stock items prioritized for physical verification.</p>
              </div>
              <span className="text-xs rounded-full border px-2 py-1 bg-background">{criticalQueue.length} items</span>
            </div>
            <div className="p-4">
              {loading ? (
                <div className="text-sm text-muted-foreground">Loading queue...</div>
              ) : criticalQueue.length === 0 ? (
                <div className="text-sm text-muted-foreground">No critical items right now.</div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {criticalQueue.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectCycleItem(item)}
                      className="rounded-lg border p-4 text-left transition hover:border-primary hover:bg-muted/40"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-medium">{item.name}</div>
                          <div className="text-xs text-muted-foreground">SKU: {item.sku}</div>
                        </div>
                        <span className="text-xs rounded-full border px-2 py-1">{item.status}</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Recorded stock</span>
                        <span className="font-semibold">{item.quantity}</span>
                      </div>
                      <div className="mt-2 text-xs text-muted-foreground">
                        Updated {format(new Date(item.updatedAt), "MMM d, HH:mm")}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="p-4 bg-muted/50 border-b">
              <h2 className="text-lg font-semibold">Adjustment History</h2>
            </div>
            <table className="min-w-full divide-y divide-border">
              <thead className="bg-muted/30">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Diff</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr><td colSpan={4} className="px-4 py-4 text-center text-sm">Loading...</td></tr>
                ) : adjustments.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-4 text-center text-sm">No adjustments yet.</td></tr>
                ) : adjustments.map((a) => (
                  <tr key={a.id} className="text-sm">
                    <td className="px-4 py-3">{format(new Date(a.createdAt), "MMM d, HH:mm")}</td>
                    <td className="px-4 py-3 font-medium">{a.product?.name}</td>
                    <td className={`px-4 py-3 font-bold ${a.difference > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {a.difference > 0 ? `+${a.difference}` : a.difference}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{a.reason || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageContentWrapper>
  );
}
