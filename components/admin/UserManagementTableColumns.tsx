/**
 * User Management Table Columns
 */

"use client";

import React from "react";
import { Column, ColumnDef } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ArrowUpDown, Eye, Pencil, Trash2, MoreVertical } from "lucide-react";
import { IoMdArrowDown, IoMdArrowUp } from "react-icons/io";
import { format } from "date-fns";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useDeleteUser, useUpdateUser } from "@/hooks/queries";
import type { UserForAdmin } from "@/types";

function getRoleColor(role: string | null): string {
  switch (role ?? "") {
    case "admin":
      return "bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300";
    case "supplier":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
    case "finance":
      return "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300";
    case "client":
      return "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-300";
    case "retailer":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
    case "user":
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300";
  }
}

type SortableHeaderProps = {
  column: Column<UserForAdmin, unknown>;
  label: string;
};

function SortableHeader({ column, label }: SortableHeaderProps) {
  const isSorted = column.getIsSorted();
  const SortingIcon =
    isSorted === "asc"
      ? IoMdArrowUp
      : isSorted === "desc"
        ? IoMdArrowDown
        : ArrowUpDown;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="" asChild>
        <div
          className={cn(
            "flex items-center select-none cursor-pointer gap-1 py-2 text-gray-900 dark:text-white",
            isSorted && "text-primary",
          )}
          aria-label={`Sort by ${label}`}
        >
          {label}
          <SortingIcon className="h-4 w-4" />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="bottom">
        <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
          <IoMdArrowUp className="mr-2 h-4 w-4" />
          Asc
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
          <IoMdArrowDown className="mr-2 h-4 w-4" />
          Desc
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Derive display username from email when name is empty (e.g. Gmail login) */
function getDisplayUsername(user: UserForAdmin): string {
  if (user.name?.trim()) return user.name.trim();
  const email = user.email ?? "";
  const at = email.indexOf("@");
  return at > 0 ? email.slice(0, at) : "—";
}

const PROMOTABLE_ROLES: Array<NonNullable<UserForAdmin["role"]>> = [
  "admin",
  "finance",
];

function formatRoleLabel(role: string | null): string {
  switch (role ?? "") {
    case "supplier":
      return "Site Manager";
    case "admin":
      return "Admin";
    case "finance":
      return "Accountant / Finance";
    case "client":
      return "Client";
    case "retailer":
      return "Retailer";
    case "user":
    default:
      return "User";
  }
}

type RemoveFromPositionItemProps = {
  user: UserForAdmin;
  disabled: boolean;
};

function RemoveFromPositionItem({
  user,
  disabled,
}: RemoveFromPositionItemProps) {
  const updateUser = useUpdateUser();

  const handleRemoveFromPosition = () => {
    if (disabled || user.role === "user") return;

    const confirmed = window.confirm(
      `Remove ${user.name} from ${user.role} position and set role to user?`,
    );
    if (!confirmed) return;

    updateUser.mutate({
      id: user.id,
      data: { role: "user" },
    });
  };

  return (
    <DropdownMenuItem
      disabled={disabled || user.role === "user" || updateUser.isPending}
      className="gap-2"
      onClick={() => {
        handleRemoveFromPosition();
      }}
    >
      <Trash2 className="h-4 w-4" />
      Remove From Position
    </DropdownMenuItem>
  );
}

type PromoteRoleItemProps = {
  user: UserForAdmin;
  role: NonNullable<UserForAdmin["role"]>;
  disabled: boolean;
};

function PromoteRoleItem({ user, role, disabled }: PromoteRoleItemProps) {
  const updateUser = useUpdateUser();
  const currentRole = user.role ?? "user";

  return (
    <DropdownMenuItem
      disabled={disabled || currentRole === role || updateUser.isPending}
      className="gap-2"
      onSelect={() => {
        if (disabled || currentRole === role) return;

        updateUser.mutate({
          id: user.id,
          data: { role },
        });
      }}
    >
      Promote to {formatRoleLabel(role)}
    </DropdownMenuItem>
  );
}

type DeleteUserItemProps = {
  user: UserForAdmin;
  disabled: boolean;
};

function DeleteUserItem({ user, disabled }: DeleteUserItemProps) {
  const deleteUser = useDeleteUser();

  return (
    <DropdownMenuItem
      disabled={disabled || deleteUser.isPending}
      className="gap-2"
      onClick={() => {
        if (disabled) return;

        const confirmed = window.confirm(
          `Delete user ${user.name} (${user.email})? This action cannot be undone.`,
        );
        if (!confirmed) return;

        deleteUser.mutate(user.id);
      }}
    >
      <Trash2 className="h-4 w-4" />
      Delete User
    </DropdownMenuItem>
  );
}

export function createUserManagementColumns(
  detailHrefBase?: string,
  currentUserId?: string | null,
): ColumnDef<UserForAdmin>[] {
  const base = detailHrefBase ?? "/admin/user-management";
  return [
    {
      accessorKey: "name",
      header: ({ column }) => <SortableHeader column={column} label="Name" />,
      cell: ({ row }) => {
        const u = row.original;
        const href = `${base}/${u.id}`;
        return (
          <Link
            href={href}
            className="font-medium truncate max-w-[140px] block text-sky-600 dark:text-sky-400 hover:text-sky-500 dark:hover:text-sky-300"
            title={u.name}
          >
            {u.name}
          </Link>
        );
      },
    },
    {
      accessorKey: "email",
      header: ({ column }) => <SortableHeader column={column} label="Email" />,
      cell: ({ row }) => (
        <span
          className="text-sm truncate max-w-[180px] block"
          title={row.original.email}
        >
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: "username",
      header: "Username",
      cell: ({ row }) => {
        const display = getDisplayUsername(row.original);
        return (
          <span
            className={cn(
              "text-sm truncate max-w-[100px] block",
              display === "—" && "text-muted-foreground",
            )}
            title={display}
          >
            {display}
          </span>
        );
      },
    },
    {
      accessorKey: "role",
      header: ({ column }) => <SortableHeader column={column} label="Role" />,
      cell: ({ row }) => {
        const r = row.original.role ?? "user";
        return <Badge className={getRoleColor(r)}>{formatRoleLabel(r)}</Badge>;
      },
    },
    {
      accessorKey: "createdAt",
      header: ({ column }) => <SortableHeader column={column} label="Joined" />,
      cell: ({ getValue }) => (
        <span className="text-sm">
          {format(new Date(getValue<string>()), "MMM dd, yyyy")}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const u = row.original;
        const href = `${base}/${u.id}`;
        const isOwner = currentUserId != null && currentUserId === u.id;
        const canEdit = true;
        const canManageRole = !isOwner;
        const canDelete = !isOwner;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg"
                aria-label="Actions"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href={href} className="gap-2 cursor-pointer">
                  <Eye className="h-4 w-4" />
                  View Detail
                </Link>
              </DropdownMenuItem>
              {canEdit ? (
                <DropdownMenuItem asChild>
                  <Link href={href} className="gap-2 cursor-pointer">
                    <Pencil className="h-4 w-4" />
                    Edit User
                  </Link>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem disabled className="gap-2">
                  <Pencil className="h-4 w-4" />
                  Edit User
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />
              {PROMOTABLE_ROLES.map((role) => (
                <PromoteRoleItem
                  key={role}
                  user={u}
                  role={role}
                  disabled={!canManageRole}
                />
              ))}

              <RemoveFromPositionItem
                user={u}
                disabled={!canManageRole}
              />

              <DropdownMenuSeparator />
              <DeleteUserItem user={u} disabled={!canDelete} />
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];
}
