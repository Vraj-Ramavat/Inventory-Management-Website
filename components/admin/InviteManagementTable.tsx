/**
 * Invite Management Table
 */

"use client";

import React from "react";
import { formatDistanceToNow } from "date-fns";
import { Copy, MailCheck, MailX } from "lucide-react";
import { useInvites } from "@/hooks/queries";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function roleBadgeClass(role: string) {
  if (role === "admin") {
    return "bg-rose-500/15 text-rose-200 border-rose-400/30";
  }
  return "bg-violet-500/15 text-violet-200 border-violet-400/30";
}

function statusBadgeClass(status: string) {
  if (status === "pending") {
    return "bg-amber-500/15 text-amber-200 border-amber-400/30";
  }
  if (status === "accepted") {
    return "bg-emerald-500/15 text-emerald-200 border-emerald-400/30";
  }
  if (status === "expired") {
    return "bg-slate-500/15 text-slate-200 border-slate-400/30";
  }
  return "bg-rose-500/15 text-rose-200 border-rose-400/30";
}

export default function InviteManagementTable() {
  const { toast } = useToast();
  const invitesQuery = useInvites("pending");

  const invites = invitesQuery.data ?? [];

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast({
        title: "Invite link copied",
        description: "Invitation link copied to clipboard.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Unable to copy invite link.",
        variant: "destructive",
      });
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Pending Invites</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Track invite delivery and copy invitation links.
        </p>
      </div>

      <div className="rounded-[20px] border border-white/10 bg-white/30 dark:bg-white/5 backdrop-blur-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-white/40 dark:bg-white/10">
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Invite Status</TableHead>
              <TableHead>Email Delivery</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invitesQuery.isPending ? (
              <TableRow>
                <TableCell colSpan={6} className="text-gray-700 dark:text-gray-200">
                  Loading invites...
                </TableCell>
              </TableRow>
            ) : invites.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-gray-700 dark:text-gray-200">
                  No pending invites found.
                </TableCell>
              </TableRow>
            ) : (
              invites.map((invite, index) => {
                const expiresAt = new Date(invite.expiresAt);
                const expiryText = formatDistanceToNow(expiresAt, {
                  addSuffix: true,
                });

                return (
                  <TableRow
                    key={invite.id}
                    className={
                      index % 2 === 0
                        ? "bg-white/30 dark:bg-white/5"
                        : "bg-white/20 dark:bg-white/10"
                    }
                  >
                    <TableCell className="text-gray-900 dark:text-white font-medium">
                      {invite.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={roleBadgeClass(invite.role)}>
                        {invite.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={statusBadgeClass(invite.status)}>
                        {invite.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {invite.emailSent ? (
                        <div className="flex items-center gap-2 text-emerald-300">
                          <MailCheck className="h-4 w-4" />
                          <span className="text-sm">Sent</span>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-rose-300">
                            <MailX className="h-4 w-4" />
                            <span className="text-sm">Failed</span>
                          </div>
                          {invite.emailError ? (
                            <p className="text-xs text-rose-200/80 max-w-[320px] truncate" title={invite.emailError}>
                              {invite.emailError}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-gray-700 dark:text-gray-300" title={expiresAt.toISOString()}>
                      {expiryText}
                    </TableCell>
                    <TableCell>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 px-2"
                        onClick={() => copyLink(invite.inviteLink)}
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        Copy link
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
