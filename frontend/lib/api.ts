import axios from 'axios';
import { toast } from 'sonner';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// API endpoints
export const endpoints = {
  health: '/health',
  upload: '/upload',
  generate: '/generate',
  chat: '/chat',
};

// Type for API responses with graceful degradation support
export interface ApiResponse<T = any> {
  data: T;
  status: number;
  message?: string;
}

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
  },

  async uploadDataset(file: File, sessionId: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('session_id', sessionId);
    
    const response = await api.post(endpoints.upload, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async generateData(file: File | null, numRows?: number, prompt?: string) {
    const formData = new FormData();
    if (file) {
      formData.append('file', file);
    }
    if (numRows) {
      formData.append('num_rows', numRows.toString());
    }
    if (prompt) {
      formData.append('prompt', prompt);
    }
    
    const response = await api.post(endpoints.generate, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async sendChatMessage(request: ChatRequest): Promise<ChatResponse> {
    const response = await api.post<ChatResponse>(endpoints.chat, request);
    return response.data;
  },
};