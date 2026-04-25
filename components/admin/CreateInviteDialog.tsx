/**
 * Create Invite Dialog (Admin)
 */

"use client";

import React, { useState } from "react";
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
import { Eye, EyeOff, Loader2, MailPlus } from "lucide-react";
import { useCreateInvite } from "@/hooks/queries";
import {
  createInviteSchema,
  type CreateInviteFormData,
} from "@/lib/validations/invite";

const ROLE_OPTIONS: Array<{ value: "supplier" | "admin" | "finance"; label: string }> = [
  { value: "supplier", label: "Site" },
  { value: "admin", label: "Admin" },
  { value: "finance", label: "Finance" },
];

export type CreateInviteDialogProps = {
  triggerLabel?: string;
  title?: string;
  description?: string;
  defaultRole?: CreateInviteFormData["role"];
  allowedRoles?: Array<CreateInviteFormData["role"]>;
};

export default function CreateInviteDialog({
  triggerLabel = "Create Invite",
  title = "Create Invite",
  description = "Create a pending invitation for onboarding.",
  defaultRole = "supplier",
  allowedRoles,
}: CreateInviteDialogProps = {}) {
  const [open, setOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const createInviteMutation = useCreateInvite();

  const filteredRoleOptions = ROLE_OPTIONS.filter((option) =>
    allowedRoles ? allowedRoles.includes(option.value) : true,
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    watch,
  } = useForm<CreateInviteFormData>({
    resolver: zodResolver(createInviteSchema),
    defaultValues: {
      email: "",
      role: defaultRole,
      expiresInDays: 7,
      password: "",
    },
  });

  const selectedRole = watch("role");

  const onSubmit = async (data: CreateInviteFormData) => {
    createInviteMutation.mutate(data, {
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

  const isPending = createInviteMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2 h-10 font-semibold inline-flex items-center justify-center rounded-xl border text-white backdrop-blur-sm transition duration-200">
          <MailPlus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="p-4 sm:p-7 sm:px-8 poppins max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-[22px] text-white flex items-center gap-3">
            <div className="p-2 rounded-xl border bg-blue-100/50 dark:bg-blue-500/20">
              <MailPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            {title}
          </DialogTitle>
          <DialogDescription className="text-white/70">
            {description}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium text-white/80">
              Email Address *
            </Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="user@example.com"
              autoComplete="off"
              className="h-11 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50"
            />
            {errors.email && (
              <p className="text-sm text-rose-400">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role" className="text-sm font-medium text-white/80">
              Invite Role
            </Label>
            <Select
              value={selectedRole}
              onValueChange={(val) =>
                setValue("role", val as CreateInviteFormData["role"])
              }
            >
              <SelectTrigger className="h-11 w-full dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50">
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
                    className="cursor-pointer focus:bg-blue-100 dark:focus:bg-white/10"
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

          <div className="space-y-2">
            <Label htmlFor="expiresInDays" className="text-sm font-medium text-white/80">
              Expiry (days)
            </Label>
            <Input
              id="expiresInDays"
              type="number"
              min={1}
              max={30}
              {...register("expiresInDays", { valueAsNumber: true })}
              className="h-11 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50"
            />
            {errors.expiresInDays && (
              <p className="text-sm text-rose-400">{errors.expiresInDays.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-sm font-medium text-white/80">
              Password (optional)
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                {...register("password")}
                placeholder="Leave blank to send invite link"
                autoComplete="new-password"
                className="h-11 pr-10 dark:border-white/20 bg-white/10 dark:bg-white/5 backdrop-blur-sm text-white placeholder:text-white/40 focus:ring-blue-500/50"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-white/60 hover:text-white/80"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-white/60">
              Enter a password to create/update this account directly. Leave blank to keep invite-only flow.
            </p>
            {errors.password && (
              <p className="text-sm text-rose-400">{errors.password.message}</p>
            )}
          </div>

          <DialogFooter className="mt-6 flex flex-col sm:flex-row items-center gap-3">
            <DialogClose asChild>
              <Button
                type="button"
                variant="secondary"
                className="h-11 w-full sm:w-auto px-8 inline-flex items-center justify-center rounded-xl border border-white/10 dark:bg-background/50 backdrop-blur-sm transition duration-200"
                disabled={isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="h-11 w-full sm:w-auto px-8 inline-flex items-center justify-center rounded-xl border text-white backdrop-blur-sm transition duration-200 disabled:opacity-50"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Invite"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
