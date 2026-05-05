"use client";

import React, { useState, useEffect, useRef } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm, FormProvider } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useProductStore } from "@/stores";
import {
  useCreateProduct,
  useUpdateProduct,
  useSuppliers,
  useWarehouses,
} from "@/hooks/queries";
import { logger } from "@/lib/logger";
import ProductName from "./form-fields/NameField";
import Quantity from "./form-fields/QuantityField";
import Price from "./form-fields/PriceField";
import ImageField from "./form-fields/ImageField";
import { Product } from "@/types";
import {
  productSchema,
  calculateProductStatus,
  type ProductFormData,
} from "@/lib/validations";

// Product to units mapping
const PRODUCT_UNITS: Record<string, string[]> = {
  Cement: ["bags", "kg", "tons", "crates"],
  Sand: ["kg", "cubic meters", "tons", "truck loads"],
  Water: ["liters", "cubic meters", "gallons", "tanks"],
};

interface AddProductDialogProps {
  allProducts: Product[];
  userId: string;
  children?: React.ReactNode;
}

export default function AddProductDialog({
  allProducts,
  userId,
  children,
}: AddProductDialogProps) {
  const [open, setOpen] = useState(false);

  const methods = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      productName: "",
      quantity: "" as unknown as number,
      price: "" as unknown as number,
      imageUrl: "",
      imageFileId: "",
      unitOfMeasure: "pcs",
    },
  });

  const { reset, watch } = methods;
  const productName = watch("productName");

  const [selectedSupplier, setSelectedSupplier] = useState<string>("");
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>("");
  const [availableUnits, setAvailableUnits] = useState<string[]>([]);
  const dialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  // Keep UI state in Zustand (selectedProduct only)
  const {
    setSelectedProduct,
    selectedProduct,
  } = useProductStore();

  // Use TanStack Query for data fetching
  const { data: suppliers = [] } = useSuppliers();
  const { data: warehouses = [] } = useWarehouses();

  const activeSuppliers = suppliers.filter(
    (supplier) => supplier.status !== false || supplier.id === selectedSupplier
  );

  // Use TanStack Query mutations
  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();

  // Update available units when product name changes
  useEffect(() => {
    if (productName && PRODUCT_UNITS[productName]) {
      const units = PRODUCT_UNITS[productName];
      setAvailableUnits(units);
      // Set the first unit as default
      methods.setValue("unitOfMeasure", units[0] ?? "pcs");
    } else {
      setAvailableUnits([]);
    }
  }, [productName, methods]);

  // Focus management when dialog opens
  useEffect(() => {
    if (open && formRef.current) {
      // Focus the first interactive element in the form
      const firstInput = formRef.current.querySelector("input, [role='combobox'], select") as HTMLElement;
      if (firstInput) {
        setTimeout(() => firstInput.focus(), 0);
      }
    }
  }, [open]);

  useEffect(() => {
    if (selectedProduct) {
      reset({
        productName: selectedProduct.name,
        quantity: selectedProduct.quantity,
        price: selectedProduct.price,
        imageUrl: selectedProduct.imageUrl || "",
        imageFileId: selectedProduct.imageFileId || "",
        unitOfMeasure: (selectedProduct as any).unitOfMeasure || "pcs",
      });
      const productWarehouse = (selectedProduct as any).warehouseId;
      const productSupplier = selectedProduct.supplierId;
      
      // Set either warehouse or supplier based on what exists
      if (productWarehouse) {
        setSelectedWarehouse(productWarehouse);
        setSelectedSupplier("");
      } else {
        setSelectedSupplier(productSupplier || "");
        setSelectedWarehouse("");
      }
    } else {
      // Reset form to default values for adding a new product
      reset({
        productName: "",
        quantity: "" as unknown as number,
        price: "" as unknown as number,
        imageUrl: "",
        imageFileId: "",
        unitOfMeasure: "pcs",
      });
      setSelectedSupplier("");
      setSelectedWarehouse("");
    }
  }, [selectedProduct, open, reset]);

  const onSubmit = async (data: ProductFormData) => {
    // Convert empty strings to 0 for quantity and price
    const quantity =
      typeof data.quantity === "string" && data.quantity === ""
        ? 0
        : Number(data.quantity);
    const price =
      typeof data.price === "string" && data.price === ""
        ? 0
        : Number(data.price);

    // Calculate status - always returns a valid ProductStatus
    const status = calculateProductStatus(quantity);

    try {
      if (!selectedProduct) {
        // Create new product using TanStack Query mutation
        await createProductMutation.mutateAsync({
          name: data.productName,
          sku: data.productName,
          price: price,
          quantity: quantity,
          status,
          categoryId: "",
          supplierId: selectedSupplier ?? "",
          userId: userId,
          warehouseId: selectedWarehouse || undefined,
          imageUrl: data.imageUrl || undefined,
          imageFileId: data.imageFileId || undefined,
          unitOfMeasure: data.unitOfMeasure,
        });

        // Close dialog on success (toast is handled by mutation hook)
        dialogCloseRef.current?.click();
        setOpen(false);
      } else {
        // Update existing product using TanStack Query mutation
        await updateProductMutation.mutateAsync({
          id: selectedProduct.id,
          name: data.productName,
          price: price,
          quantity: quantity,
          status,
          supplierId: selectedSupplier || undefined,
          warehouseId: selectedWarehouse || undefined,
          imageUrl: data.imageUrl || undefined,
          imageFileId: data.imageFileId || undefined,
          unitOfMeasure: data.unitOfMeasure,
        });

        // Close dialog on success (toast is handled by mutation hook)
        setOpen(false);
      }
    } catch (error) {
      // Error toast is handled by the mutation hooks
      // Just log for debugging
      logger.error("Product operation error:", error);
    }
  };

  const isSubmitting = createProductMutation.isPending || updateProductMutation.isPending;
  // Form is valid if product name AND (either supplier OR warehouse) is selected
  const isFormValid = !!methods.watch("productName") && (!!selectedSupplier || !!selectedWarehouse);

  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      // When opening the dialog for adding a new product, clear any selected product
      setSelectedProduct(null);
    } else {
      // When closing the dialog, also clear the selected product to ensure clean state
      setSelectedProduct(null);
    }
    setOpen(newOpen);
  };

  return (
    <>
      {children ? (
        React.cloneElement(children as React.ReactElement<any>, {
          onClick: () => setOpen(true),
        })
      ) : (
        <Button 
          type="button"
          onClick={() => setOpen(true)}
          className="h-10 font-semibold inline-flex items-center justify-center rounded-xl border text-white backdrop-blur-sm transition duration-200 dark:"
        >
          +Add Product
        </Button>
      )}
      <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="p-4 sm:p-7 sm:px-8 poppins max-h-[90vh] overflow-y-auto z-[60]"
      >
        <DialogHeader>
          <DialogTitle className="text-[22px] text-white">
            {selectedProduct ? "Update Product" : "Add Product"}
          </DialogTitle>
          <DialogDescription className="text-white/70">
            Enter the details of the product below.
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...methods}>
          {/* react-hook-form handleSubmit passes a ref; rule is for raw refs during render */}
          {/* eslint-disable-next-line react-hooks/refs */}
          <form ref={formRef} onSubmit={methods.handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ProductName />
              <Quantity />
              <Price />
              <div className="mt-5 flex flex-col gap-2">
                <label className="text-sm font-medium text-white/80">
                  Unit of Measure
                </label>
                <Select
                  value={methods.watch("unitOfMeasure")}
                  onValueChange={(value) =>
                    methods.setValue("unitOfMeasure", value)
                  }
                >
                  <SelectTrigger className="h-11 w-full dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-rose-500/50">
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[120]">
                    {availableUnits.length > 0 ? (
                      availableUnits.map((unit) => (
                        <SelectItem
                          key={unit}
                          value={unit}
                          className="cursor-pointer text-gray-900 dark:text-white focus:bg-rose-100 dark:focus:bg-white/10 focus:text-gray-900 dark:focus:text-white"
                        >
                          {unit}
                        </SelectItem>
                      ))
                    ) : (
                      <div className="px-3 py-2 text-sm text-muted-foreground">
                        Select a product first
                      </div>
                    )}
                  </SelectContent>
                </Select>
              </div>
              <ImageField />
              <div className="mt-5 flex flex-col gap-2">
                <label className="text-sm font-medium text-white/80">
                  Site <span className="text-white/50">(or select Warehouse below)</span>
                </label>
                <Select
                  value={selectedSupplier}
                  onValueChange={(value) => {
                    setSelectedSupplier(value);
                    // Auto-clear warehouse when site is selected
                    setSelectedWarehouse("");
                  }}
                  disabled={!!selectedWarehouse}
                >
                  <SelectTrigger className="h-11 w-full dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-rose-500/50 disabled:opacity-50 disabled:cursor-not-allowed">
                    <SelectValue placeholder="Select Site" />
                  </SelectTrigger>
                  <SelectContent
                    className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[110]"
                    position="popper"
                    sideOffset={5}
                    align="start"
                  >
                    {activeSuppliers.map((supplier) => (
                      <SelectItem
                        key={supplier.id}
                        value={supplier.id}
                        className="cursor-pointer text-gray-900 dark:text-white focus:bg-rose-100 dark:focus:bg-white/10 focus:text-gray-900 dark:focus:text-white"
                      >
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedWarehouse && (
                  <p className="text-xs text-white/50">Warehouse selected. Clear it to select a site.</p>
                )}
              </div>
              <div className="mt-5 flex flex-col gap-2">
                <label className="text-sm font-medium text-white/80">
                  Warehouse <span className="text-white/50">(or select Site above)</span>
                </label>
                <Select
                  value={selectedWarehouse}
                  onValueChange={(value) => {
                    setSelectedWarehouse(value);
                    // Auto-clear supplier when warehouse is selected
                    setSelectedSupplier("");
                  }}
                  disabled={!!selectedSupplier}
                >
                  <SelectTrigger className="h-11 w-full dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-rose-500/50 disabled:opacity-50 disabled:cursor-not-allowed">
                    <SelectValue placeholder="Select Warehouse" />
                  </SelectTrigger>
                  <SelectContent
                    className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[110]"
                    position="popper"
                    sideOffset={5}
                    align="start"
                  >
                    {warehouses.map((warehouse) => (
                      <SelectItem
                        key={warehouse.id}
                        value={warehouse.id}
                        className="cursor-pointer text-gray-900 dark:text-white focus:bg-rose-100 dark:focus:bg-white/10 focus:text-gray-900 dark:focus:text-white"
                      >
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedSupplier && (
                  <p className="text-xs text-white/50">Site selected. Clear it to select a warehouse.</p>
                )}
              </div>
            </div>
            <DialogFooter className="mt-9 mb-4 flex flex-col sm:flex-row items-center gap-4">
              <DialogClose asChild>
                <Button
                  ref={dialogCloseRef}
                  variant="secondary"
                  className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border border-white/10 dark:bg-background/50 backdrop-blur-sm   transition duration-200 dark:hover:bg-accent/50 hover:border-white/20 dark:hover:border-white/20  dark:"
                >
                  Cancel
                </Button>
              </DialogClose>
              <Button
                type="submit"
                className="h-11 w-full sm:w-auto px-11 inline-flex items-center justify-center rounded-xl border text-white  backdrop-blur-sm transition duration-200 dark: disabled:opacity-50"
                disabled={isSubmitting || !isFormValid}
              >
                {isSubmitting
                  ? "Loading..."
                  : selectedProduct
                  ? "Update Product"
                  : "Add Product"}
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
      </Dialog>
    </>
  );
}
