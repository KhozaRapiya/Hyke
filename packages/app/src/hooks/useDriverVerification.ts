/**
 * useDriverVerification — fetch and submit driver verification data.
 *
 * Returns the driver's current driverStatus, the latest verification record,
 * and a submitDocuments function that posts document URLs + ID number to the API.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getDriverStatus,
  submitDriverDocuments,
} from '@/api/client';
import type { DriverStatusResponse } from '@/api/client';
import { useAuthStore } from '@/store/auth';

export const DRIVER_STATUS_KEY = ['driver', 'status'] as const;

export function useDriverVerification() {
  const { token } = useAuthStore();
  const queryClient = useQueryClient();

  const statusQuery = useQuery<DriverStatusResponse>({
    queryKey: DRIVER_STATUS_KEY,
    queryFn:  () => getDriverStatus(token!),
    enabled:  !!token,
  });

  const submitMutation = useMutation({
    mutationFn: (body: {
      idDocumentUrl:   string;
      licenceUrl:      string;
      vehiclePhotoUrl: string;
      selfieUrl:       string;
      idNumber:        string;
    }) => submitDriverDocuments(token!, body),
    onSuccess: () => {
      // Refresh the status after a successful submission
      void queryClient.invalidateQueries({ queryKey: DRIVER_STATUS_KEY });
    },
  });

  return {
    driverStatus:  statusQuery.data?.driverStatus ?? 'unverified',
    verification:  statusQuery.data?.verification ?? null,
    isLoading:     statusQuery.isLoading,
    error:         statusQuery.error,
    submitDocuments:  submitMutation.mutateAsync,
    isSubmitting:  submitMutation.isPending,
    submitError:   submitMutation.error,
  };
}
