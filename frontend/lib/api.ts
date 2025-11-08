import axios from 'axios';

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

// Type for API responses
export interface ApiResponse<T = any> {
  data: T;
  status: number;
  message?: string;
}

// Example API methods
export const apiService = {
  async checkHealth() {
    const response = await api.get<{ status: string }>(endpoints.health);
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
};