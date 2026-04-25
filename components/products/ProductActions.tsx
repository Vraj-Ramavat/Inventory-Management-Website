import { Product, Supplier, Warehouse } from "@/types";
import { useProductStore } from "@/stores";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";
import {
  useCreateProduct,
  useDeleteProduct,
  useReviewEligibility,
  useReviewsByProduct,
  useDeleteProductReview,
  useSuppliers,
  useWarehouses,
} from "@/hooks/queries";
import { useAuth } from "@/contexts";
import { useToast } from "@/hooks/use-toast";
import { logger } from "@/lib/logger";
import { queryKeys } from "@/lib/react-query";
import { MoreVertical, Eye, Edit, Trash2, Copy, Star, Pencil, ArrowRightLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertDialogWrapper } from "@/components/dialogs";
import WriteEditReviewDialog from "@/components/product-reviews/WriteEditReviewDialog";
import type { ProductReview } from "@/types";
import { useQueryClient } from "@tanstack/react-query";

interface ProductsDropDownProps {
  row: {
    original: Product;
  };
  /** Base path for detail link (e.g. "/admin" when on admin products page). */
  detailBase?: string;
}

export default function ProductsDropDown({ row, detailBase = "" }: ProductsDropDownProps) {
  // Keep UI state in Zustand (setSelectedProduct, setOpenProductDialog)
  const { setSelectedProduct, setOpenProductDialog } = useProductStore();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Use TanStack Query mutations
  const createProductMutation = useCreateProduct();
  const deleteProductMutation = useDeleteProduct();
  const suppliersQuery = useSuppliers();
  const warehousesQuery = useWarehouses();

  const router = useRouter();

  // Alert dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<ProductReview | null>(null);
  const [deleteReviewId, setDeleteReviewId] = useState<string | null>(null);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [transferSourceType, setTransferSourceType] = useState<"site" | "warehouse">("site");
  const [sourceSiteId, setSourceSiteId] = useState(row.original.supplierId ?? "");
  const [sourceWarehouseSelectionId, setSourceWarehouseSelectionId] = useState("");
  const [transferTargetType, setTransferTargetType] = useState<"site" | "warehouse">("site");
  const [destinationSiteId, setDestinationSiteId] = useState("");
  const [destinationWarehouseId, setDestinationWarehouseId] = useState("");
  const [transferQuantity, setTransferQuantity] = useState("1");
  const [transferNotes, setTransferNotes] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  const productId = row.original.id;
  const productName = row.original.name;
  const { data: eligibility } = useReviewEligibility(productId);
  const { data: reviews = [] } = useReviewsByProduct(productId, { status: "all" });
  const deleteReviewMutation = useDeleteProductReview();

  const isSupplierRole = user?.role === "supplier";
  const isClientRole = user?.role === "client" || user?.role === "user";
  const isAdminRole = user?.role === "admin";

  const eligible = eligibility?.eligible ?? false;
  const firstSlot = eligibility?.slots?.[0];
  const myReviews = user ? reviews.filter((r) => r.userId === user.id) : [];
  const canWriteReview = isSupplierRole || (eligible && firstSlot != null);

  // Determine loading states from mutations
  const isCopying = createProductMutation.isPending;
  const isDeleting = deleteProductMutation.isPending;
  const canEditOrDeleteReview = !isSupplierRole && myReviews.length > 0;

  const suppliers = suppliersQuery.data ?? [];
  const warehouses = warehousesQuery.data ?? [];

  const getSiteWarehouseId = (site?: Supplier | null): string | null => {
    return site?.warehouseId ?? site?.warehouse?.id ?? null;
  };

  const sourceSite = useMemo<Supplier | null>(() => {
    return suppliers.find((site) => site.id === sourceSiteId) ?? null;
  }, [suppliers, sourceSiteId]);

  const sourceWarehouseId = useMemo<string | null>(() => {
    if (transferSourceType === "site") {
      return getSiteWarehouseId(sourceSite);
    }
    return sourceWarehouseSelectionId || null;
  }, [transferSourceType, sourceSite, sourceWarehouseSelectionId]);

  const sourceWarehouse = useMemo<Warehouse | null>(() => {
    if (!sourceWarehouseId) return null;
    return warehouses.find((warehouse) => warehouse.id === sourceWarehouseId) ?? null;
  }, [warehouses, sourceWarehouseId]);

  const siteSourceOptions = useMemo(() => suppliers, [suppliers]);

  const siteTransferOptions = useMemo(() => {
    return suppliers.filter((site) => site.id !== sourceSiteId);
  }, [suppliers, sourceSiteId]);

  const warehouseTransferOptions = useMemo(() => {
    return warehouses.filter((warehouse) => warehouse.id !== sourceWarehouseId);
  }, [warehouses, sourceWarehouseId]);

  // Debug log removed to prevent payload errors

  // Handle Copy Product
  const handleCopyProduct = async () => {
    try {
      const uniqueSku = `${row.original.sku}-${Date.now()}`;

      // Create product copy using TanStack Query mutation
      await createProductMutation.mutateAsync({
        name: `${row.original.name} (copy)`,
        sku: uniqueSku,
        price: row.original.price,
        quantity: row.original.quantity,
        status: row.original.status || "Available",
        categoryId: row.original.categoryId,
        supplierId: row.original.supplierId,
        userId: row.original.userId,
      });

      // Refresh router (toast is handled by mutation hook)
      router.refresh();
    } catch (error) {
      // Error toast is handled by the mutation hook
      logger.error("Error copying product:", error);
    }
  };

  // Handle Edit Product
  const handleEditProduct = () => {
    try {
      setSelectedProduct(row.original);
      setOpenProductDialog(true);
    } catch (error) {
      logger.error("Error opening edit dialog:", error);
    }
  };

  const handleOpenWriteReview = () => {
    setEditingReview(null);
    setReviewDialogOpen(true);
  };
  const handleOpenEditReview = () => {
    const first = myReviews[0];
    if (first) {
      setEditingReview(first);
      setReviewDialogOpen(true);
    }
  };
  const handleReviewDialogClose = (open: boolean) => {
    setReviewDialogOpen(open);
    if (!open) setEditingReview(null);
  };
  const handleConfirmDeleteReview = () => {
    if (!deleteReviewId) return;
    deleteReviewMutation.mutate(deleteReviewId, {
      onSuccess: () => setDeleteReviewId(null),
      onError: () => setDeleteReviewId(null),
    });
  };

  // Handle Delete Product Confirmation — use mutate() with callbacks so no unhandled
  // promise rejection occurs when delete fails (e.g. 409 active orders). The dialog
  // does not await onAction, so mutateAsync would leave a rejected promise and
  // trigger the Next.js "1 Issue" overlay. Callbacks keep handling silent/graceful.
  const handleConfirmDeleteProduct = () => {
    deleteProductMutation.mutate(row.original.id, {
      onSuccess: () => {
        setDeleteDialogOpen(false);
        router.refresh();
      },
      onError: () => {
        // Toast already shown by useDeleteProduct onError; close dialog gracefully
        setDeleteDialogOpen(false);
      },
    });
  };

  const resetTransferForm = () => {
    setTransferSourceType("site");
    setSourceSiteId(row.original.supplierId ?? "");
    setSourceWarehouseSelectionId("");
    setTransferTargetType("site");
    setDestinationSiteId("");
    setDestinationWarehouseId("");
    setTransferQuantity("1");
    setTransferNotes("");
  };

  const openTransferDialog = () => {
    resetTransferForm();
    setTransferDialogOpen(true);
  };

  const handleCloseTransferDialog = () => {
    setTransferDialogOpen(false);
    resetTransferForm();
  };

  const resolveSiteWarehouseId = async (siteId: string): Promise<string | null> => {
    const fromList = getSiteWarehouseId(
      suppliers.find((site) => site.id === siteId) ?? null,
    );
    if (fromList) return fromList;

    try {
      const response = await fetch(`/api/suppliers/${siteId}`);
      if (!response.ok) return null;
      const site = (await response.json()) as Supplier;
      return getSiteWarehouseId(site);
    } catch {
      return null;
    }
  };

  const handleSubmitTransfer = async () => {
    // Validate source is selected
    if (transferSourceType === "site" && !sourceSiteId) {
      toast({
        title: "Source Site Required",
        description: "Select a source site.",
        variant: "destructive",
      });
      return;
    }
    if (transferSourceType === "warehouse" && !sourceWarehouseSelectionId) {
      toast({
        title: "Source Warehouse Required",
        description: "Select a source warehouse.",
        variant: "destructive",
      });
      return;
    }

    // Validate destination is selected
    if (transferTargetType === "site" && !destinationSiteId) {
      toast({
        title: "Destination Site Required",
        description: "Select a destination site.",
        variant: "destructive",
      });
      return;
    }
    if (transferTargetType === "warehouse" && !destinationWarehouseId) {
      toast({
        title: "Destination Warehouse Required",
        description: "Select a destination warehouse.",
        variant: "destructive",
      });
      return;
    }

    // Get warehouse IDs (may be null if site doesn't have assigned warehouse)
    let fromWarehouseId: string | null = null;
    if (transferSourceType === "site") {
      fromWarehouseId = await resolveSiteWarehouseId(sourceSiteId);
    } else {
      fromWarehouseId = sourceWarehouseSelectionId || null;
    }

    const quantity = Number.parseInt(transferQuantity, 10);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast({
        title: "Invalid Quantity",
        description: "Please enter a valid transfer quantity.",
        variant: "destructive",
      });
      return;
    }

    // Get destination warehouse ID (may be null if site doesn't have assigned warehouse)
    let toWarehouseId: string | null = null;
    if (transferTargetType === "site") {
      toWarehouseId = await resolveSiteWarehouseId(destinationSiteId);
    } else {
      toWarehouseId = destinationWarehouseId || null;
    }

    const isSiteToSiteTransfer =
      transferSourceType === "site" && transferTargetType === "site";

    // Only check for same warehouse if both are warehouse-to-warehouse transfers with warehouse IDs
    if (
      toWarehouseId &&
      fromWarehouseId &&
      toWarehouseId === fromWarehouseId &&
      !isSiteToSiteTransfer
    ) {
      toast({
        title: "Invalid Transfer",
        description: "Source and destination warehouses cannot be the same.",
        variant: "destructive",
      });
      return;
    }

    setIsTransferring(true);
    try {
      const response = await fetch("/api/operations/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: row.original.id,
          fromWarehouseId,
          toWarehouseId,
          allowSameWarehouse: isSiteToSiteTransfer && toWarehouseId === fromWarehouseId,
          sourceType: transferSourceType,
          targetType: transferTargetType,
          sourceSiteId: transferSourceType === "site" ? sourceSiteId : null,
          destinationSiteId:
            transferTargetType === "site" ? destinationSiteId : null,
          quantity,
          notes: transferNotes,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to transfer stock");
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.supplierPortal.overview() }),
        queryClient.invalidateQueries({ queryKey: queryKeys.warehouses.lists() }),
      ]);

      toast({
        title: "Transfer Completed",
        description: `Transferred ${quantity} unit(s) of ${row.original.name}.`,
      });
      handleCloseTransferDialog();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to transfer stock";
      toast({
        title: "Transfer Failed",
        description:
          message === "Insufficient stock in source warehouse"
            ? "Insufficient transferable stock in warehouse allocations for this product."
            : message,
        variant: "destructive",
      });
    } finally {
      setIsTransferring(false);
    }
  };

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 w-8 p-0">
          <span className="sr-only">Open menu</span>
          <MoreVertical className="h-4 w-4 text-gray-600 dark:text-gray-300" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="border border-white/10 backdrop-blur-sm shadow-lg"
      >
        {!isClientRole && (
          <DropdownMenuItem asChild>
            <Link href={detailBase ? `${detailBase}/products/${row.original.id}` : `/products/${row.original.id}`} className="flex items-center gap-2">
              <Eye className="h-4 w-4" />
              View Details
            </Link>
          </DropdownMenuItem>
        )}
        {!isClientRole && !isSupplierRole && (
          <>
            <DropdownMenuItem onClick={handleCopyProduct} disabled={isCopying || isSupplierRole || isClientRole} className="flex items-center gap-2">
              <Copy className="h-4 w-4" />
              {isCopying ? "Duplicating..." : "Create Duplicate"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleEditProduct} disabled={isSupplierRole || isClientRole} className="flex items-center gap-2">
              <Edit className="h-4 w-4" />
              Edit Product
            </DropdownMenuItem>
            {isAdminRole && (
              <DropdownMenuItem onClick={openTransferDialog} className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4" />
                Transfer Stock
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onClick={() => setDeleteDialogOpen(true)}
              disabled={isDeleting || isSupplierRole || isClientRole}
              className="flex items-center gap-2 text-red-600 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              {isDeleting ? "Deleting..." : "Delete Product"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem
          onClick={handleOpenWriteReview}
          disabled={!canWriteReview}
          className="flex items-center gap-2"
          title={
            canWriteReview
              ? undefined
              : "Purchase this product to write a review"
          }
        >
          <Star className="h-4 w-4" />
          Write review
        </DropdownMenuItem>
        {!isSupplierRole && (
          <>
            <DropdownMenuItem
              onClick={handleOpenEditReview}
              disabled={!canEditOrDeleteReview}
              className="flex items-center gap-2"
            >
              <Pencil className="h-4 w-4" />
              Edit review
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => myReviews[0] && setDeleteReviewId(myReviews[0].id)}
              disabled={!canEditOrDeleteReview}
              className="flex items-center gap-2 text-red-600 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
              Delete review
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>

    {/* Write / Edit Review Dialog */}
    <WriteEditReviewDialog
      open={reviewDialogOpen}
      onOpenChange={handleReviewDialogClose}
      productId={productId}
      productName={productName}
      orderId={editingReview ? undefined : firstSlot?.orderId}
      orderItemId={editingReview ? undefined : firstSlot?.orderItemId ?? undefined}
      existingReview={editingReview}
    />

    {/* Delete Review Confirmation */}
    {!isSupplierRole && (
      <AlertDialogWrapper
        open={!!deleteReviewId}
        onOpenChange={(open) => !open && setDeleteReviewId(null)}
        title="Delete review"
        description="Are you sure you want to delete this review? This cannot be undone."
        actionLabel="Delete"
        actionLoadingLabel="Deleting..."
        isLoading={deleteReviewMutation.isPending}
        onAction={handleConfirmDeleteReview}
        onCancel={() => setDeleteReviewId(null)}
      />
    )}

    {/* Delete Confirmation Dialog */}
    <AlertDialogWrapper
      open={deleteDialogOpen}
      onOpenChange={setDeleteDialogOpen}
      title="Delete Product"
      description={`Are you sure you want to delete "${row.original.name}"? This action cannot be undone.`}
      actionLabel="Delete"
      actionLoadingLabel="Deleting..."
      isLoading={isDeleting}
      onAction={handleConfirmDeleteProduct}
      onCancel={() => setDeleteDialogOpen(false)}
    />

    <Dialog open={transferDialogOpen} onOpenChange={setTransferDialogOpen}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Transfer Product Stock</DialogTitle>
          <DialogDescription>
            Transfer between site and warehouse combinations using explicit source and destination.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border p-3 bg-muted/20">
            <p className="text-sm font-medium">Product: {row.original.name}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Source Site: {sourceSite?.name ?? "Unknown"}
            </p>
            <p className="text-xs text-muted-foreground">
              Source Warehouse: {sourceWarehouse?.name ?? "Unassigned"}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Transfer From</label>
            <Select
              value={transferSourceType}
              onValueChange={(value: "site" | "warehouse") => {
                setTransferSourceType(value);
                setSourceWarehouseSelectionId("");
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="site">Site</SelectItem>
                <SelectItem value="warehouse">Warehouse</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {transferSourceType === "site" ? (
            <div className="space-y-2">
              <label className="text-sm font-medium">Source Site</label>
              <Select value={sourceSiteId} onValueChange={setSourceSiteId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select source site" />
                </SelectTrigger>
                <SelectContent>
                  {siteSourceOptions.map((site) => (
                    <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium">Source Warehouse</label>
              <Select
                value={sourceWarehouseSelectionId}
                onValueChange={setSourceWarehouseSelectionId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select source warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Transfer To</label>
            <Select
              value={transferTargetType}
              onValueChange={(value: "site" | "warehouse") => {
                setTransferTargetType(value);
                setDestinationSiteId("");
                setDestinationWarehouseId("");
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="site">Another Site</SelectItem>
                <SelectItem value="warehouse">Warehouse</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {transferTargetType === "site" ? (
            <div className="space-y-2">
              <label className="text-sm font-medium">Destination Site</label>
              <Select value={destinationSiteId} onValueChange={setDestinationSiteId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select destination site" />
                </SelectTrigger>
                <SelectContent>
                  {siteTransferOptions.map((site) => (
                    <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium">Destination Warehouse</label>
              <Select value={destinationWarehouseId} onValueChange={setDestinationWarehouseId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select destination warehouse" />
                </SelectTrigger>
                <SelectContent>
                  {warehouseTransferOptions.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={warehouse.id}>
                      {warehouse.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Quantity</label>
            <Input
              type="number"
              min={1}
              value={transferQuantity}
              onChange={(event) => setTransferQuantity(event.target.value)}
              placeholder="Enter quantity"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Notes (optional)</label>
            <Input
              value={transferNotes}
              onChange={(event) => setTransferNotes(event.target.value)}
              placeholder="Reason or remarks"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCloseTransferDialog} disabled={isTransferring}>
            Cancel
          </Button>
          <Button onClick={handleSubmitTransfer} disabled={isTransferring}>
            {isTransferring ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Transferring...
              </>
            ) : (
              "Confirm Transfer"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>
  );
}
