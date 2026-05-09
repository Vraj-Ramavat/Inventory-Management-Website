"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Package2 } from "lucide-react";

import { useProducts } from "@/hooks/queries";
import { useToast } from "@/hooks/use-toast";
import { queryKeys, invalidateAllRelatedQueries } from "@/lib/react-query";
import { useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export default function ProductUsedDialog() {
  const [open, setOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [usedQuantity, setUsedQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: products = [], isLoading } = useProducts();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const orderedProducts = useMemo(() => {
    return [...products].sort((left, right) => {
      const leftAvailable = Number(left.quantity ?? 0) > 0 ? 1 : 0;
      const rightAvailable = Number(right.quantity ?? 0) > 0 ? 1 : 0;
      if (leftAvailable !== rightAvailable) {
        return rightAvailable - leftAvailable;
      }
      return left.name.localeCompare(right.name);
    });
  }, [products]);

  const availableProducts = useMemo(
    () => orderedProducts.filter((product) => Number(product.quantity ?? 0) > 0),
    [orderedProducts],
  );

  const previouslyUsedProducts = useMemo(
    () => orderedProducts.filter((product) => Number(product.quantity ?? 0) <= 0),
    [orderedProducts],
  );

  const selectedProduct = useMemo(
    () => orderedProducts.find((product) => product.id === productId) ?? null,
    [orderedProducts, productId],
  );

  useEffect(() => {
    if (!productId) {
      const fallbackProduct = availableProducts[0] ?? previouslyUsedProducts[0];
      if (fallbackProduct) {
        setProductId(fallbackProduct.id);
      }
    }
  }, [productId, availableProducts, previouslyUsedProducts]);

  useEffect(() => {
    if (!open) {
      setNote("");
      setUsedQuantity("1");
      const firstProduct = availableProducts[0] ?? previouslyUsedProducts[0];
      if (firstProduct) {
        setProductId((current) => current || firstProduct.id);
      }
    }
  }, [open, availableProducts, previouslyUsedProducts]);

  const handleSubmit = async () => {
    const quantity = Number(usedQuantity);

    if (!productId) {
      toast({
        title: "Select a product",
        description: "Choose the product that was used.",
        variant: "destructive",
      });
      return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      toast({
        title: "Invalid quantity",
        description: "Used quantity must be a positive whole number.",
        variant: "destructive",
      });
      return;
    }

    if (selectedProduct && quantity > selectedProduct.quantity) {
      toast({
        title: "Quantity too high",
        description: "Used quantity cannot exceed the current stock.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/operations/product-used", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          productId,
          usedQuantity: quantity,
          note,
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(error?.error || "Failed to record product usage");
      }

      invalidateAllRelatedQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
      queryClient.invalidateQueries({ queryKey: queryKeys.portal.supplier() });
      queryClient.invalidateQueries({ queryKey: queryKeys.supplierPortal.overview() });

      toast({
        title: "Success",
        description: `Recorded ${quantity} used for ${selectedProduct?.name ?? "the selected product"}.`,
      });

      setOpen(false);
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Failed to record product usage.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          className={cn(
            "h-9 rounded-full bg-emerald-600 px-3 text-white shadow-sm transition-colors hover:bg-emerald-700 sm:h-10 sm:px-4",
          )}
        >
          <Package2 className="h-4 w-4" />
          <span className="hidden sm:inline">Add Product</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Add Product</DialogTitle>
          <DialogDescription>
            Add products from your assigned site. Available products are shown first, and previously used stock-out products remain selectable until an admin removes them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="product-used-product">Product</Label>
            <Select value={productId} onValueChange={setProductId}>
              <SelectTrigger id="product-used-product">
                <SelectValue placeholder={isLoading ? "Loading products..." : "Select product"} />
              </SelectTrigger>
              <SelectContent>
                {availableProducts.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Available on this site</SelectLabel>
                    {availableProducts.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name} {product.sku ? `(${product.sku})` : ""} - Stock: {product.quantity}
                        {product.remark ? ` • ${product.remark === "used" ? "Used" : "New"}` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}

                {availableProducts.length > 0 && previouslyUsedProducts.length > 0 && (
                  <SelectSeparator />
                )}

                {previouslyUsedProducts.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Previously used or stock-out products</SelectLabel>
                    {previouslyUsedProducts.map((product) => (
                      <SelectItem key={product.id} value={product.id}>
                        {product.name} {product.sku ? `(${product.sku})` : ""} - Stock: {product.quantity}
                        {product.remark ? ` • ${product.remark === "used" ? "Used" : "New"}` : ""}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-used-quantity">Used Quantity</Label>
              <Input
                id="product-used-quantity"
                type="number"
                min={1}
                step={1}
                value={usedQuantity}
                onChange={(event) => setUsedQuantity(event.target.value)}
                placeholder="Enter quantity used"
              />
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Current stock</p>
              <p>{selectedProduct ? selectedProduct.quantity : "No product selected"}</p>
              {selectedProduct?.remark && (
                <p>
                  Remark: {selectedProduct.remark === "used" ? "Used" : "New"}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-used-note">Note</Label>
            <Textarea
              id="product-used-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional note, for example site usage or issue reason"
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting || isLoading}>
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Usage"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}