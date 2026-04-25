"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts";
import { logger } from "@/lib/logger";
import {
  useSuppliers,
  useCreateSupplier,
  useUpdateSupplier,
  useWarehouses,
} from "@/hooks/queries";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { clearBodyScrollLock } from "@/lib/utils";
import { Supplier } from "@/types";
import { createSupplierColumns } from "./SupplierTableColumns";

interface AddSupplierDialogProps {
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  editingSupplier?: Supplier | null;
  onEditSupplier?: (supplier: Supplier) => void;
}

export default function AddSupplierDialog({
  children,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  editingSupplier: externalEditingSupplier,
  onEditSupplier,
}: AddSupplierDialogProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  
  // Use controlled or internal state
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = useCallback((value: boolean) => {
    if (isControlled && controlledOnOpenChange) {
      controlledOnOpenChange(value);
    } else {
      setInternalOpen(value);
    }
  }, [isControlled, controlledOnOpenChange]);
  const [supplierName, setSupplierName] = useState("");
  const [supplierDescription, setSupplierDescription] = useState("");
  const [supplierNotes, setSupplierNotes] = useState("");
  const [supplierWarehouseId, setSupplierWarehouseId] = useState<string>("none");
  const [supplierStatus, setSupplierStatus] = useState(true); // Default to active
  const [internalEditingSupplier, setInternalEditingSupplier] = useState<Supplier | null>(null);
  
  // Use external or internal editing site
  const editingSupplier = externalEditingSupplier !== undefined
    ? externalEditingSupplier
    : internalEditingSupplier;
  
  const setEditingSupplier = externalEditingSupplier !== undefined && onEditSupplier
    ? onEditSupplier
    : setInternalEditingSupplier;
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierDescription, setNewSupplierDescription] = useState("");
  const [newSupplierNotes, setNewSupplierNotes] = useState("");
  const [newSupplierWarehouseId, setNewSupplierWarehouseId] = useState<string>("none");
  const [newSupplierStatus, setNewSupplierStatus] = useState(true);
  const [sorting, setSorting] = useState<SortingState>([]);

  // Sync external editing site with form fields
  useEffect(() => {
    if (externalEditingSupplier) {
      setNewSupplierName(externalEditingSupplier.name);
      setNewSupplierDescription(externalEditingSupplier.description || "");
      setNewSupplierNotes(externalEditingSupplier.notes || "");
      setNewSupplierWarehouseId(externalEditingSupplier.warehouseId || "none");
      setNewSupplierStatus(externalEditingSupplier.status ?? true);
    } else if (externalEditingSupplier === null) {
      // Clear form when editing site is explicitly set to null
      setNewSupplierName("");
      setNewSupplierDescription("");
      setNewSupplierNotes("");
      setNewSupplierWarehouseId("none");
      setNewSupplierStatus(true);
    }
  }, [externalEditingSupplier]);

  // Reset form fields when dialog closes (only when not editing)
  useEffect(() => {
    if (!open && !editingSupplier) {
      setSupplierName("");
      setSupplierDescription("");
      setSupplierNotes("");
      setSupplierWarehouseId("none");
      setSupplierStatus(true);
    }
  }, [open, editingSupplier]);

  // Use TanStack Query for data fetching
  const { data: suppliers = [], isLoading } = useSuppliers();
  const { data: warehouses = [] } = useWarehouses();

  // Use TanStack Query mutations
  const createSupplierMutation = useCreateSupplier();
  const updateSupplierMutation = useUpdateSupplier();

  const { toast } = useToast();
  const { user, isLoggedIn } = useAuth();

  // Determine loading states from mutations
  const isSubmitting = createSupplierMutation.isPending;
  const isEditing = updateSupplierMutation.isPending;

  const handleAddSupplier = async () => {
    if (supplierName.trim() === "") {
      toast({
        title: "Error",
        description: "Supplier name cannot be empty",
        variant: "destructive",
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "Error",
        description: "User ID is required",
        variant: "destructive",
      });
      return;
    }

    try {
      await createSupplierMutation.mutateAsync({
        name: supplierName,
        userId: user.id,
        warehouseId:
          user?.role === "admin" && supplierWarehouseId !== "none"
            ? supplierWarehouseId
            : null,
        status: supplierStatus,
        description: supplierDescription.trim() || null,
        notes: supplierNotes.trim() || null,
      });

      // Clear inputs on success (toast is handled by mutation hook)
      setSupplierName("");
      setSupplierDescription("");
      setSupplierNotes("");
      setSupplierWarehouseId("none");
      setSupplierStatus(true);
    } catch (error) {
      // Error toast is handled by the mutation hook
      logger.error("Error adding site:", error);
    }
  };

  // Handle Edit Site - called from table actions
  const handleEditSupplier = useCallback((supplier: Supplier) => {
    if (externalEditingSupplier !== undefined && onEditSupplier) {
      // If controlled, call the external handler
      onEditSupplier(supplier);
    } else {
      // If internal, set state directly
      setInternalEditingSupplier(supplier);
    }
    setNewSupplierName(supplier.name);
    setNewSupplierDescription(supplier.description || "");
    setNewSupplierNotes(supplier.notes || "");
    setNewSupplierWarehouseId(supplier.warehouseId || "none");
    setNewSupplierStatus(supplier.status ?? true);
    // Open dialog if controlled
    if (isControlled) {
      setOpen(true);
    }
  }, [externalEditingSupplier, onEditSupplier, isControlled, setOpen]);

  // Handle Update Site
  const handleUpdateSupplier = async () => {
    if (!editingSupplier) return;

    if (newSupplierName.trim() === "") {
      toast({
        title: "Error",
        description: "Supplier name cannot be empty",
        variant: "destructive",
      });
      return;
    }

    try {
      await updateSupplierMutation.mutateAsync({
        id: editingSupplier.id,
        name: newSupplierName,
        warehouseId:
          user?.role === "admin" && newSupplierWarehouseId !== "none"
            ? newSupplierWarehouseId
            : null,
        status: newSupplierStatus,
        description: newSupplierDescription.trim() || null,
        notes: newSupplierNotes.trim() || null,
      });

      // Clear editing state on success (toast is handled by mutation hook)
      if (externalEditingSupplier === undefined) {
        setInternalEditingSupplier(null);
      } else if (onEditSupplier) {
        onEditSupplier(null as any);
      }
      setNewSupplierName("");
      setNewSupplierDescription("");
      setNewSupplierNotes("");
      setNewSupplierWarehouseId("none");
      setNewSupplierStatus(true);
      // Close dialog if controlled
      if (isControlled) {
        setOpen(false);
      }
    } catch (error) {
      // Error toast is handled by the mutation hook
      logger.error("Error editing site:", error);
    }
  };

  // Cancel editing
  const handleCancelEdit = () => {
    if (externalEditingSupplier === undefined) {
      setInternalEditingSupplier(null);
    } else if (onEditSupplier) {
      onEditSupplier(null as any);
    }
    setNewSupplierName("");
    setNewSupplierDescription("");
    setNewSupplierNotes("");
    setNewSupplierWarehouseId("none");
    setNewSupplierStatus(true);
    // Close dialog if controlled
    if (isControlled) {
      setOpen(false);
    }
  };

  // Create table columns with edit handler; close dialog before navigating so overlay/scroll-lock don't block the new page
  const columns = useMemo<ColumnDef<Supplier>[]>(
    () => createSupplierColumns(handleEditSupplier, () => setOpen(false)),
    [handleEditSupplier, setOpen]
  );

  // Set up TanStack Table
  const table = useReactTable({
    data: suppliers || [],
    columns,
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      setOpen(nextOpen);
      if (!nextOpen) {
        // Radix scroll lock can persist after close; clear so page stays clickable (#3797)
        setTimeout(clearBodyScrollLock, 100);
      }
    },
    [setOpen]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        {children || (
          <Button className="h-10 font-semibold">+Add Site</Button>
        )}
      </DialogTrigger>
      <DialogContent className="p-4 sm:p-7 sm:px-8 poppins max-h-[90vh] overflow-y-auto  ">
        <DialogHeader>
          <DialogTitle className="text-[22px] text-white">
            {editingSupplier ? "Edit Site" : "Add Site"}
          </DialogTitle>
          <DialogDescription className="text-white/70">
            {editingSupplier
              ? "Update the site name"
              : "Enter the name of the new site"}
          </DialogDescription>
        </DialogHeader>
        {/* Conditional rendering for Add/Edit forms */}
        {editingSupplier ? (
          <div className="mt-4">
            <div className="pb-4">
              <label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                Site Name
              </label>
              <Input
                value={newSupplierName}
                onChange={(e) => setNewSupplierName(e.target.value)}
                placeholder="Site Name"
                className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            <div className="pb-4">
              <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                Description (Optional)
              </Label>
              <Textarea
                value={newSupplierDescription}
                onChange={(e) => setNewSupplierDescription(e.target.value)}
                placeholder="Enter site description..."
                rows={3}
                maxLength={500}
                className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            <div className="pb-4">
              <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                Notes (Optional)
              </Label>
              <Textarea
                value={newSupplierNotes}
                onChange={(e) => setNewSupplierNotes(e.target.value)}
                placeholder="Enter site notes..."
                rows={3}
                maxLength={1000}
                className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            {user?.role === "admin" && (
              <div className="pb-4">
                <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                  Assigned Warehouse
                </Label>
                <Select
                  value={newSupplierWarehouseId}
                  onValueChange={setNewSupplierWarehouseId}
                >
                  <SelectTrigger className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[100]">
                    <SelectItem value="none">Unassigned</SelectItem>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="pb-4 flex items-center gap-2">
              <Checkbox
                id="edit-supplier-status"
                checked={newSupplierStatus}
                onCheckedChange={(checked) => setNewSupplierStatus(checked === true)}
                className="data-[state=checked]:bg-emerald-500/70"
              />
              <Label
                htmlFor="edit-supplier-status"
                className="text-sm font-medium text-white/80 dark:text-white/80 cursor-pointer"
              >
                Active (Inactive sites will not appear while creating products)
              </Label>
            </div>
            <DialogFooter className="mt-9 mb-4 flex flex-col sm:flex-row items-center gap-4">
              <Button
                onClick={handleCancelEdit}
                variant="secondary"
                className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border border-white/10 dark:border-white/10 dark:bg-background/50 backdrop-blur-sm   transition duration-200 dark:hover:bg-accent/50 hover:border-white/20 dark:hover:border-white/20  dark:"
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpdateSupplier}
                className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border dark:border-primary/30 dark:from-primary/70 dark:via-primary/50 dark:to-primary/30 text-white  backdrop-blur-sm transition duration-200 dark:hover:border-primary/40 dark:hover:from-primary/80 dark:hover:via-primary/60 dark:hover:to-primary/40"
                disabled={isEditing}
              >
                {isEditing ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <>
            <div className="pb-4">
              <Input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="New Site"
                className="mt-4 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            <div className="pb-4">
              <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                Description (Optional)
              </Label>
              <Textarea
                value={supplierDescription}
                onChange={(e) => setSupplierDescription(e.target.value)}
                placeholder="Enter site description..."
                rows={3}
                maxLength={500}
                className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            <div className="pb-4">
              <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                Notes (Optional)
              </Label>
              <Textarea
                value={supplierNotes}
                onChange={(e) => setSupplierNotes(e.target.value)}
                placeholder="Enter site notes..."
                rows={3}
                maxLength={1000}
                className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible: focus-visible:ring-emerald-500/50 "
              />
            </div>
            {user?.role === "admin" && (
              <div className="pb-4">
                <Label className="text-sm font-medium mb-2 block text-white/80 dark:text-white/80">
                  Assigned Warehouse
                </Label>
                <Select
                  value={supplierWarehouseId}
                  onValueChange={setSupplierWarehouseId}
                >
                  <SelectTrigger className="mt-2 w-full bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[100]">
                    <SelectItem value="none">Unassigned</SelectItem>
                    {warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="pb-4 flex items-center gap-2">
              <Checkbox
                id="supplier-status"
                checked={supplierStatus}
                onCheckedChange={(checked) => setSupplierStatus(checked === true)}
                className="data-[state=checked]:bg-emerald-500/70"
              />
              <Label
                htmlFor="supplier-status"
                className="text-sm font-medium text-white/80 dark:text-white/80 cursor-pointer"
              >
                Active (Inactive sites will not appear while creating products)
              </Label>
            </div>
            <DialogFooter className="mt-9 mb-4 flex flex-col sm:flex-row items-center gap-4">
              <DialogClose asChild>
                <Button
                  variant={"secondary"}
                  className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border border-white/10 dark:border-white/10 dark:bg-background/50 backdrop-blur-sm   transition duration-200 dark:hover:bg-accent/50 hover:border-white/20 dark:hover:border-white/20  dark:"
                >
                  Cancel
                </Button>
              </DialogClose>
              <Button
                onClick={handleAddSupplier}
                className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border text-white  backdrop-blur-sm transition duration-200 dark: "
                disabled={isSubmitting}
              >
                {isSubmitting ? "Creating..." : "Add Site"}
              </Button>
            </DialogFooter>
          </>
        )}

        {/* Sites Table */}
        <div className="mt-6">
          <h3 className="text-lg font-semibold mb-4 text-white/90 dark:text-white">
            Sites{" "}
            {suppliers && suppliers.length > 0 && (
              <span className="text-white/90 dark:text-white">
                ({suppliers.length})
              </span>
            )}
          </h3>
          <div className="rounded-md border border-white/10   backdrop-blur-sm">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow
                    key={headerGroup.id}
                    className="bg-white/40 dark:bg-white/10"
                  >
                    {headerGroup.headers.map((header) => (
                      <TableCell
                        key={header.id}
                        style={{
                          width: `${header.column.columnDef.size || 100}%`,
                        }}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="text-center text-gray-900 dark:text-white"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row, index) => (
                    <TableRow
                      key={row.id}
                      data-state={row.getIsSelected() && "selected"}
                      className={
                        index % 2 === 0
                          ? "bg-white/30 dark:bg-white/5"
                          : "bg-white/20 dark:bg-white/10"
                      }
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell
                          key={cell.id}
                          style={{
                            width: `${cell.column.columnDef.size || 100}%`,
                          }}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="text-center text-gray-900 dark:text-white"
                    >
                      No sites found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
