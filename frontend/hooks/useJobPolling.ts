import { useState, useEffect, useRef, useCallback } from 'react';
import { apiService, ApiError } from '@/lib/api';

interface JobStatus {
  job_id?: string;
  status: 'pending' | 'processing' | 'success' | 'failed' | 'completed';
  validation?: any;
  bias_report?: any;
  download_url?: string;
  tables?: Array<{
    table_name: string;
    download_url: string | null;
    rows?: number;
  }>;
  model_used?: string;
  rows?: number;
  created_at?: string;
  started_at?: string;
  finished_at?: string;
  error_text?: string;
}

interface JobData {
  validation?: any;
  bias_report?: any;
  download_url?: string;
  tables?: Array<{
    table_name: string;
    download_url: string | null;
    rows?: number;
  }>;
  model_used?: string;
  rows?: number;
}

interface UseJobPollingReturn {
  jobStatus: JobStatus | null;
  jobData: JobData | null;
  isLoading: boolean;
  error: string | null;
  stopPolling: () => void;
  poll: (jobId: string, onSuccess?: (status: JobStatus) => void, onError?: (error: Error) => void) => void;
}

/**
 * Custom hook for polling job status from the backend.
 * Polls every 1.5 seconds until job completes (success or failed).
 * 
 * @returns {UseJobPollingReturn} Object containing jobStatus, jobData, isLoading, error, stopPolling, and poll function
 */
export function useJobPolling(): UseJobPollingReturn {
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [jobData, setJobData] = useState<JobData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const currentJobIdRef = useRef<string | null>(null);
  const onSuccessRef = useRef<((status: JobStatus) => void) | undefined>(undefined);
  const onErrorRef = useRef<((error: Error) => void) | undefined>(undefined);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  /**
   * Stop polling for the current job
   */
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    currentJobIdRef.current = null;
    setIsLoading(false);
  }, []);

  /**
   * Poll job status from the backend
   * @param jobId - The job ID to poll
   * @param onSuccess - Callback when job completes successfully
   * @param onError - Callback when polling fails
   */
  const poll = useCallback(
    (jobId: string, onSuccess?: (status: JobStatus) => void, onError?: (error: Error) => void) => {
      // Stop any existing polling
      stopPolling();

      // Set up new polling
      currentJobIdRef.current = jobId;
      onSuccessRef.current = onSuccess;
      onErrorRef.current = onError;
      setIsLoading(true);
      setError(null);
      setJobStatus(null);
      setJobData(null);

      // Immediate first check
      const checkStatus = async () => {
        if (currentJobIdRef.current !== jobId) {
          // Job ID changed, stop polling
          return;
        }

        try {
          const status = await apiService.getJobStatus(jobId);
          
          // Extract job status (handle both nested and flat response formats)
          const statusValue = status.job?.status || status.status;
          
          // Update state
          setJobStatus(status as JobStatus);
          
          // Extract job data
          const data: JobData = {
            validation: status.validation || status.job?.validation,
            bias_report: status.bias_report || status.job?.bias_report,
            download_url: status.download_url || status.job?.download_url,
            tables: status.tables || status.job?.tables,
            model_used: status.model_used || status.job?.model_used,
            rows: status.rows || status.job?.rows,
          };
          setJobData(data);

          // Check if job is complete
          if (statusValue === 'success' || statusValue === 'failed' || statusValue === 'completed') {
            // Stop polling
            stopPolling();

            // Call success callback
            if (onSuccessRef.current) {
              onSuccessRef.current(status as JobStatus);
            }
          }
        } catch (err: any) {
          // Handle 404 as job not found yet - continue polling
          if (err instanceof ApiError && err.status === 404) {
            // Job might not exist yet, continue polling
            return;
          }

          // Other errors - stop polling and call error callback
          stopPolling();
          const errorMessage = err instanceof ApiError ? err.message : err.message || 'Failed to poll job status';
          setError(errorMessage);

          if (onErrorRef.current) {
            onErrorRef.current(err instanceof Error ? err : new Error(errorMessage));
          }
        }
      };

      // Initial check
      checkStatus();

      // Set up interval for polling every 1.5 seconds
      intervalRef.current = setInterval(() => {
        checkStatus();
      }, 1500);
    },
    [stopPolling]
  );

  return {
    jobStatus,
    jobData,
    isLoading,
    error,
    stopPolling,
    poll,
  };
}

