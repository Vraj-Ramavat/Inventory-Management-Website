/**
 * Invites (admin) query hooks
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, getErrorMessage } from "@/lib/api";
import { queryKeys, invalidateAllRelatedQueries } from "@/lib/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts";
import type { InviteForAdmin, CreateInviteInput } from "@/types";

type InviteCreateResponse = InviteForAdmin & {
  emailSent?: boolean;
  emailWarning?: string;
  directUserCreated?: boolean;
};

export function useInvites(status = "pending") {
  const { user } = useAuth();

  return useQuery({
    queryKey: queryKeys.invites.list({ status }),
    queryFn: async () => {
      const response = await apiClient.invites.getAll(status);
      return response.data;
    },
    enabled: user?.role === "admin",
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: CreateInviteInput) => {
      const response = await apiClient.invites.create(data);
      return response.data as InviteCreateResponse;
    },
    onSuccess: (data: InviteCreateResponse) => {
      invalidateAllRelatedQueries(queryClient);

      if (data.directUserCreated) {
        toast({
          title: "User created",
          description: `Account for ${data.email} was created successfully.`,
        });
        return;
      }

      if (data.emailSent) {
        toast({
          title: "Invite email sent",
          description: `Invitation was emailed to ${data.email}.`,
        });
      } else {
        toast({
          title: "Invite created without email",
          description:
            data.emailWarning ||
            `Invitation was created for ${data.email}, but email was not sent.`,
          variant: "destructive",
        });
      }
    },
    onError: (error: unknown) => {
      toast({
        title: "Invite failed",
        description: getErrorMessage(error) || "Failed to create invite.",
        variant: "destructive",
      });
    },
  });
}
