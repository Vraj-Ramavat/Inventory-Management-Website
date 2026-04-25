"use client";

import { Label } from "@/components/ui/label";
import { MdError } from "react-icons/md";
import { useFormContext, Controller } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PRODUCT_OPTIONS = ["Cement", "Sand", "Water"];

export default function ProductName() {
  const {
    formState: { errors },
    control,
  } = useFormContext();

  return (
    <div className="mt-5 flex flex-col gap-2">
      <Label htmlFor="product-name" className="text-white/80">
        {`Product's Name`}
      </Label>
      <div className="flex gap-2 items-center">
        <Controller
          name="productName"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger
                id="product-name"
                className="h-11 bg-white/10 dark:bg-white/5 backdrop-blur-sm border dark:border-white/20 text-white placeholder:text-white/40 focus-visible:ring-rose-500/50"
              >
                <SelectValue placeholder="Select a product..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-950 border-white/20 z-[150]" side="bottom">
                {PRODUCT_OPTIONS.map((product) => (
                  <SelectItem key={product} value={product}>
                    {product}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>

      {errors.productName && (
        <div className="text-red-500 flex gap-1 items-center text-[13px]">
          <MdError />
          <p>The product name is required</p>
        </div>
      )}
    </div>
  );
}
