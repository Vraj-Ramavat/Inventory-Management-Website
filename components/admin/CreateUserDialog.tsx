/**
 * Create User Dialog (Admin)
 */

"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Eye, EyeOff, UserPlus } from "lucide-react";
import { useCreateUser } from "@/hooks/queries";
import {
  createUserAdminSchema,
  type CreateUserAdminFormData,
} from "@/lib/validations/user-management";

const ROLE_OPTIONS = [
  { value: "user", label: "User", color: "text-gray-600 dark:text-gray-400" },
  { value: "admin", label: "Admin", color: "text-rose-600 dark:text-rose-400" },
  {
    value: "supplier",
    label: "Site Manager",
    color: "text-violet-600 dark:text-violet-400",
  },
  {
    value: "finance",
    label: "Accountant / Finance",
    color: "text-indigo-600 dark:text-indigo-400",
  },
  {
    value: "client",
    label: "Client",
    color: "text-emerald-600 dark:text-emerald-400",
  },
  {
    value: "retailer",
    label: "Retailer",
    color: "text-amber-600 dark:text-amber-400",
  },
];

export type CreateUserDialogProps = {
  triggerLabel?: string;
  title?: string;
  description?: string;
  defaultRole?: CreateUserAdminFormData["role"];
  allowedRoles?: Array<NonNullable<CreateUserAdminFormData["role"]>>;
  autoNameFromEmail?: boolean;
};

export default function CreateUserDialog({
  triggerLabel = "Create User",
  title = "Create New User",
  description = "Add a new user to the system.",
  defaultRole = "user",
  allowedRoles,
  autoNameFromEmail = false,
}: CreateUserDialogProps = {}) {
  const [open, setOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const createUserMutation = useCreateUser();

  const filteredRoleOptions = ROLE_OPTIONS.filter((option) =>
    allowedRoles ? allowedRoles.includes(option.value as NonNullable<CreateUserAdminFormData["role"]>) : option.value !== "admin",
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<CreateUserAdminFormData>({
    resolver: zodResolver(createUserAdminSchema),
    defaultValues: {
      email: "",
      name: "",
      password: "",
      role: defaultRole,
    },
  });

  const selectedRole = watch("role");
  const emailValue = watch("email");
  const nameValue = watch("name");

  useEffect(() => {
    if (!autoNameFromEmail) return;
    const hasName = !!nameValue?.trim();
    const emailPrefix = emailValue?.split("@")[0]?.trim();
    if (!hasName && emailPrefix) {
      setValue("name", emailPrefix, { shouldValidate: true });
    }
  }, [autoNameFromEmail, emailValue, nameValue, setValue]);

  const onSubmit = async (data: CreateUserAdminFormData) => {
    const payload =
      autoNameFromEmail && !data.name?.trim()
        ? {
            ...data,
            name: data.email.split("@")[0]?.trim() || "User",
          }
        : data;

    createUserMutation.mutate(payload, {
      onSuccess: () => {
        reset();
        setOpen(false);
      },
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      reset();
      setShowPassword(false);
    }
  };

  const isPending = createUserMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2 h-10 font-semibold inline-flex items-center justify-center rounded-xl border text-white  backdrop-blur-sm transition duration-200 dark:">
          <Plus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="p-4 sm:p-7 sm:px-8 poppins max-h-[90vh] overflow-y-auto  "
      >
        <DialogHeader>
          <DialogTitle className="text-[22px] text-white flex items-center gap-3">
            <div className="p-2 rounded-xl border bg-blue-100/50 dark:bg-blue-500/20">
              <UserPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            {title}
          </DialogTitle>
          <DialogDescription className="text-white/70">
            {description}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          {!autoNameFromEmail && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label
                  htmlFor="name"
                  className="text-sm font-medium text-white/80"
                >
                  Full Name *
                </Label>
                <Input
                  id="name"
                  {...register("name")}
                  placeholder="John Doe"
                  autoComplete="off"
                  className="h-11 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50 "
                />
                {errors.name && (
                  <p className="text-sm text-rose-400">{errors.name.message}</p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label
              htmlFor="email"
              className="text-sm font-medium text-white/80"
            >
              Email Address *
            </Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="john@example.com"
              autoComplete="off"
              className="h-11 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50 "
            />
            {errors.email && (
              <p className="text-sm text-rose-400">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-sm font-medium text-white/80"
            >
              Password *
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                {...register("password")}
                placeholder="••••••••"
                autoComplete="new-password"
                className="h-11 pr-10 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50 "
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-white/60 hover:text-white/80"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
            {errors.password && (
              <p className="text-sm text-rose-400">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role" className="text-sm font-medium text-white/80">
              User Role
            </Label>
            <Select
              value={selectedRole ?? "user"}
              onValueChange={(val) =>
                setValue("role", val as CreateUserAdminFormData["role"])
              }
            >
              <SelectTrigger className="h-11 w-full dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50 ">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent
                className="dark:border-white/10 bg-white/80 dark:bg-popover/50 backdrop-blur-sm z-[100]"
                position="popper"
                sideOffset={5}
                align="start"
              >
                {filteredRoleOptions.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    value={opt.value}
                    className={`cursor-pointer focus:bg-blue-100 dark:focus:bg-white/10 focus:text-gray-900 dark:focus:text-white ${opt.color}`}
                  >
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.role && (
              <p className="text-sm text-rose-400">{errors.role.message}</p>
            )}
          </div>

          <DialogFooter className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <DialogClose asChild>
              <Button
                type="button"
                variant="secondary"
                className="h-11 w-full sm:w-auto px-8 inline-flex items-center justify-center rounded-xl border border-white/10 dark:bg-background/50 backdrop-blur-sm   transition duration-200 dark:hover:bg-accent/50 hover:border-white/20 dark:hover:border-white/20"
                disabled={isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="h-11 w-full sm:w-auto px-8 inline-flex items-center justify-center rounded-xl border text-white  backdrop-blur-sm transition duration-200 dark:  disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create User"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
