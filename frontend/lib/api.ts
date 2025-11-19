<<<<<<< HEAD
import axios, { AxiosInstance, AxiosError, AxiosRequestConfig, AxiosResponse } from 'axios';
import { supabase } from './supabase';
=======
import axios from 'axios';
import { toast } from 'sonner';
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d

// Base URL from environment variable
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Create axios instance
export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout
});

// Custom error class for API errors
export class ApiError extends Error {
  constructor(
    message: string,
    public status?: number,
    public detail?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Get auth token from Supabase
async function getAuthToken(): Promise<string | null> {
  if (!supabase) {
    return null; // Return null instead of throwing
  }

  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) {
      // Log but don't throw - allow requests without auth
      console.debug('Failed to get session:', error.message);
      return null;
    }
    
    if (!session?.access_token) {
      // No active session - return null (not an error)
      return null;
    }
    
    return session.access_token;
  } catch (error) {
    // Log but don't throw - allow requests without auth
    console.debug('Authentication error:', error instanceof Error ? error.message : 'Unknown error');
    return null;
  }
}

// Request interceptor: Attach auth token to every request
api.interceptors.request.use(
  async (config) => {
    try {
      // Always try to get token, but don't fail if unavailable
      const token = await getAuthToken();
      
      // Set Authorization header if token is available
      if (token) {
        config.headers = config.headers || {};
        config.headers['Authorization'] = `Bearer ${token}`;
      }
      // If no token, continue without Authorization header (for unauthenticated requests)
      
      // IMPORTANT: If the data is FormData, don't set Content-Type header
      // Axios will automatically set it with the correct boundary
      if (config.data instanceof FormData) {
        // Remove Content-Type header if it exists - axios will set it automatically
        if (config.headers) {
          delete config.headers['Content-Type'];
          delete config.headers['content-type'];
        }
      }
      
      return config;
    } catch (error) {
      // If we can't get a token, continue without it (don't reject the request)
      // This allows unauthenticated requests to proceed
      return config;
    }
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor: Handle errors globally
api.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  (error: AxiosError) => {
    // Handle network/timeout errors
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      throw new ApiError('Request timeout. Please check your connection and try again.');
    }
    
    if (error.code === 'ERR_NETWORK' || !error.response) {
      throw new ApiError('Network error. Please check your connection and try again.');
    }
    
    // Handle backend error format: { detail: "..." }
    const response = error.response;
    const data = response?.data as any;
    const status = response?.status;
    
    let errorMessage = 'An unexpected error occurred';
    let errorDetail: string | undefined;
    
    // Try to extract error message from various possible formats
    if (data) {
      if (data.detail) {
        // FastAPI typically returns { detail: "error message" }
        if (typeof data.detail === 'string') {
          errorMessage = data.detail;
          errorDetail = data.detail;
        } else if (typeof data.detail === 'object') {
          // Handle nested error objects
          errorMessage = JSON.stringify(data.detail);
          errorDetail = JSON.stringify(data.detail);
        }
      } else if (data.message) {
        errorMessage = typeof data.message === 'string' ? data.message : JSON.stringify(data.message);
      } else if (data.error) {
        errorMessage = typeof data.error === 'string' ? data.error : JSON.stringify(data.error);
      } else if (typeof data === 'string') {
        // Sometimes the response is just a string
        errorMessage = data;
      } else {
        // Try to stringify the entire response if it's an object
        try {
          errorMessage = JSON.stringify(data);
        } catch {
          errorMessage = 'An unexpected error occurred';
        }
      }
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    // Provide more context for upload errors
    if (status === 401) {
      errorMessage = 'Authentication failed. Please log in and try again.';
    } else if (status === 413) {
      errorMessage = 'File too large. Please upload a smaller file.';
    } else if (status === 400) {
      if (!errorMessage || errorMessage === 'An unexpected error occurred') {
        errorMessage = 'Invalid request. Please check your file format and try again.';
      }
    } else if (status === 500) {
      if (!errorMessage || errorMessage === 'An unexpected error occurred') {
        errorMessage = 'Server error. Please try again later or contact support.';
      }
    }
    
    throw new ApiError(
      errorMessage,
      status,
      errorDetail
    );
  }
);

// API endpoints
export const endpoints = {
  health: '/health',
  chat: '/chat',
  chatHealth: '/chat/health',
  upload: '/api/upload',
  multiUpload: '/api/multi-upload',
  generate: '/api/generate',
  jobStatus: (jobId: string) => `/api/job-status/${jobId}`,
  datasets: '/api/datasets',
  jobs: '/api/jobs',
  registerDataset: '/api/register-dataset',
};

// Type for API responses with graceful degradation support
export interface ApiResponse<T = any> {
  data: T;
  status: number;
  message?: string;
}

<<<<<<< HEAD
// Helper function: GET request
export async function get<T = any>(
  url: string,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.get<T>(url, config);
  return response.data;
}

// Helper function: POST request (JSON body)
export async function post<T = any>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.post<T>(url, data, config);
  return response.data;
}

// Helper function: Upload request (multipart/form-data)
export async function upload<T = any>(
  url: string,
  formData: FormData,
  config?: AxiosRequestConfig
): Promise<T> {
  // Don't set Content-Type header manually - let axios set it with boundary
  // Setting it manually can break multipart/form-data uploads
  // Also need to ensure we don't override headers that might interfere with FormData
  const headers: Record<string, string> = {};
  
  // Copy over any custom headers from config, but exclude Content-Type
  if (config?.headers) {
    Object.keys(config.headers).forEach(key => {
      const lowerKey = key.toLowerCase();
      // Skip Content-Type - axios will set it automatically with boundary
      if (lowerKey !== 'content-type') {
        headers[key] = config.headers![key] as string;
      }
    });
  }
  
  const response = await api.post<T>(url, formData, {
    ...config,
    headers: {
      ...headers,
      // Explicitly do NOT set Content-Type - axios will set it automatically
    },
  });
  return response.data;
}

// Helper function: Poll job status
export async function pollJobStatus(
  jobId: string,
  options?: {
    interval?: number; // Poll interval in ms (default: 2000)
    maxAttempts?: number; // Max polling attempts (default: 150 = 5 minutes at 2s interval)
    onProgress?: (status: any) => void; // Callback for status updates
  }
): Promise<any> {
  const {
    interval = 2000,
    maxAttempts = 150,
    onProgress,
  } = options || {};

  let attempts = 0;
  
  while (attempts < maxAttempts) {
    try {
      const status = await get(endpoints.jobStatus(jobId));
      
      // Call progress callback if provided
      if (onProgress) {
        onProgress(status);
      }
      
      // Check if job is complete
      const jobStatus = status.job?.status || status.status;
      if (jobStatus === 'success' || jobStatus === 'failed' || jobStatus === 'completed') {
        return status;
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, interval));
      attempts++;
    } catch (error) {
      // If it's a 404, job might not exist yet - continue polling
      if (error instanceof ApiError && error.status === 404) {
        await new Promise(resolve => setTimeout(resolve, interval));
        attempts++;
        continue;
      }
      // Otherwise, throw the error
      throw error;
    }
  }
  
  throw new ApiError(`Job status polling timed out after ${maxAttempts} attempts`);
}

// API service methods
export const apiService = {
  // Health check
  async checkHealth(): Promise<{ status: string }> {
    return get<{ status: string }>(endpoints.health);
=======
// Type for degraded responses
export interface DegradedResponse {
  status: 'degraded';
  data: any;
  source: 'memory' | 'fallback';
  warning: string;
}

// Type for chat request
export interface ChatRequest {
  message: string;
  session_id: string;
  file_url?: string;
}

// Type for chat response
export interface ChatResponse {
  response: string;
  metadata: {
    intent?: any;
    file_path?: string;
    dataset_id?: string;
    model_used?: string;
    num_rows?: number;
    columns?: string[];
    degraded?: boolean;
    warning?: string;
  };
  session_id: string;
}

// Response interceptor to detect and handle degraded responses
api.interceptors.response.use(
  (response) => {
    // Check if response indicates degradation
    const data = response.data;
    if (data && typeof data === 'object') {
      // Check for degraded status in metadata
      if (data.metadata?.degraded || data.status === 'degraded') {
        const warning = data.metadata?.warning || data.warning || 'Service is running in degraded mode';
        toast.warning(warning, {
          duration: 5000,
          description: 'Some features may be limited. Data may not persist across sessions.'
        });
      }
    }
    return response;
  },
  (error) => {
    // Handle errors with retry logic for transient errors
    if (error.response) {
      const status = error.response.status;
      // Retry on 5xx errors (server errors) or 429 (rate limit)
      if (status >= 500 || status === 429) {
        // Could implement retry logic here if needed
        console.warn(`Server error ${status}, consider retrying`);
      }
    }
    return Promise.reject(error);
  }
);

// API methods with graceful degradation support
export const apiService = {
  async checkHealth() {
    const response = await api.get<{ status: string; issues?: string[] }>(endpoints.health);
    return response.data;
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
  },

  // Chat endpoints
  async sendChatMessage(message: string, sessionId?: string): Promise<any> {
    // Get session token explicitly for logging
    let authToken: string | null = null;
    try {
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        authToken = session?.access_token || null;
      }
    } catch (error) {
      console.warn('Failed to get session token for logging:', error);
    }

    const body = {
      message,
      session_id: sessionId,
    };

    // Log request details
    console.debug('Sending to /chat:', body);
    console.debug('Chat headers:', {
      Authorization: authToken ? `Bearer ${authToken.substring(0, 20)}...` : 'NOT SET',
      'Content-Type': 'application/json',
    });

    try {
      const response = await post(endpoints.chat, body);
      
      // Log raw response before parsing
      console.debug('Raw /chat response:', response);
      
      return response;
    } catch (error: any) {
      // Log error response if available
      if (error.response) {
        console.debug('Raw /chat error response:', error.response.data);
      }
      throw error;
    }
  },

  // Upload endpoint
  async uploadDataset(file: File): Promise<any> {
    // Runtime type check: MUST be a File instance
    if (!(file instanceof File)) {
      throw new Error(`Upload Error: Expected File instance, got ${typeof file}. Do not convert to ArrayBuffer, Blob, or BytesIO.`)
    }

    // Debug logging to confirm correct type
    console.debug('File object:', {
      type: file.constructor.name,
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
      isFile: file instanceof File
    })

    // Create FormData and append the File object AS-IS
    const formData = new FormData();
    formData.append('file', file);
    
    return upload(endpoints.upload, formData);
  },

  // Get auth token helper
  async getAuthToken(): Promise<string | null> {
    return getAuthToken();
  },

  // Register dataset endpoint (for storage-based architecture)
  async registerDataset(filename: string, storage_path: string): Promise<any> {
    return post<{ message: string; dataset_id: string; columns: string[]; rows: number; filename: string; storage_path: string }>(
      endpoints.registerDataset,
      { filename, storage_path }
    );
  },

  // Multi-upload endpoint
  async uploadMultipleDatasets(files: File[], relationsJson: string, groupName?: string): Promise<any> {
    // Runtime type check: All files MUST be File instances
    files.forEach((file, index) => {
      if (!(file instanceof File)) {
        throw new Error(`Upload Error: File at index ${index} is not a File instance. Got ${typeof file}. Do not convert to ArrayBuffer, Blob, or BytesIO.`)
      }
    })

    // Debug logging to confirm correct types
    console.debug('File objects:', files.map(f => ({
      type: f.constructor.name,
      name: f.name,
      size: f.size,
      isFile: f instanceof File
    })))

    // Create FormData and append File objects AS-IS
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    formData.append('relations_json', relationsJson);
    if (groupName) {
      formData.append('group_name', groupName);
    }
    
    return upload(endpoints.multiUpload, formData);
  },

<<<<<<< HEAD
  // Generate endpoint
  async generateData(params: {
    intent_json: string;
    dataset_id?: string;
  }): Promise<any> {
    const formData = new FormData();
    formData.append('intent_json', params.intent_json);
    if (params.dataset_id) {
      formData.append('dataset_id', params.dataset_id);
    }
    
    return upload(endpoints.generate, formData);
  },

  // Job status endpoint
  async getJobStatus(jobId: string): Promise<any> {
    return get(endpoints.jobStatus(jobId));
  },

  // Poll job status with progress callback
  async pollJobStatus(
    jobId: string,
    options?: {
      interval?: number;
      maxAttempts?: number;
      onProgress?: (status: any) => void;
    }
  ): Promise<any> {
    return pollJobStatus(jobId, options);
  },

  // Datasets endpoint
  async listDatasets(limit?: number): Promise<any> {
    return get(endpoints.datasets, {
      params: limit ? { limit } : undefined,
    });
  },

  // Jobs endpoint (if it exists)
  async listJobs(limit?: number): Promise<any> {
    return get(endpoints.jobs, {
      params: limit ? { limit } : undefined,
    });
  },
};

// Export default for convenience
export default apiService;
=======
  async sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
    const response = await api.post<ChatResponse>(endpoints.chat, request);
    return response.data;
  },
};
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
