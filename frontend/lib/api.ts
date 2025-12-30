import axios, {
  AxiosInstance,
  AxiosError,
  AxiosRequestConfig,
  AxiosResponse,
} from "axios";
import { supabase } from "./supabase";

/* -------------------------------
   🔧 BASE CONFIG
-------------------------------- */
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

/* -------------------------------
   ⚠️ CUSTOM ERROR CLASS
-------------------------------- */
export class ApiError extends Error {
  status?: number;
  detail?: string;

  constructor(message: string, status?: number, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/* -------------------------------
   🔐 AUTH TOKEN HANDLING
-------------------------------- */
async function getAuthToken(): Promise<string | null> {
  try {
    if (!supabase) return null;

    const { data, error } = await supabase.auth.getSession();
    if (error) return null;

    return data.session?.access_token ?? null;
  } catch (err) {
    return null;
  }
}

/* -------------------------------
   📌 REQUEST INTERCEPTOR
-------------------------------- */
api.interceptors.request.use(
  async (config) => {
    const token = await getAuthToken();

    config.headers = config.headers || {};

    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }

    // Let browser set boundaries for FormData
    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/* -------------------------------
   ⚠️ RESPONSE INTERCEPTOR
-------------------------------- */
api.interceptors.response.use(
  (res: AxiosResponse) => res,
  (error: AxiosError) => {
    let message = "Unexpected error";
    let detail = undefined;

    if (error.code === "ERR_NETWORK") {
      throw new ApiError(
        "Cannot reach backend server. Is FastAPI running?",
        0
      );
    }

    if (error.message?.toLowerCase().includes("timeout")) {
      throw new ApiError("Server timeout. Please try again.");
    }

    const data = error.response?.data as any;

    if (data?.detail) {
      message = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      detail = data.detail;
    } else if (data?.error) {
      message = data.error;
    } else if (typeof data === "string") {
      message = data;
    }

    throw new ApiError(message, error.response?.status, detail);
  }
);

/* -------------------------------
   🌐 RAW HTTP HELPERS
-------------------------------- */
export async function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await api.get(url, config);
  return res.data;
}

export async function post<T>(
  url: string,
  data?: any,
  config?: AxiosRequestConfig
): Promise<T> {
  const res = await api.post(url, data, config);
  return res.data;
}

export async function upload<T>(
  url: string,
  formData: FormData,
  config?: AxiosRequestConfig
): Promise<T> {
  const headers: any = config?.headers || {};
  delete headers["Content-Type"];

  const res = await api.post(url, formData, { ...config, headers });
  return res.data;
}

/* -------------------------------
   🧠 API SERVICE WRAPPER
-------------------------------- */
export const apiService = {
  async sendChatMessage(message: string, sessionId?: string, datasetId?: string) {
    const body: any = { message };
    if (sessionId) body.session_id = sessionId;
    if (datasetId) body.dataset_id = datasetId;

    return post("/api/chat", body);
  },

  async uploadDataset(file: File) {
    if (!(file instanceof File)) {
      throw new ApiError("Upload failed: only File objects allowed.");
    }
    const fd = new FormData();
    fd.append("file", file);
    return upload("/api/upload", fd);
  },

  async uploadVisual(file: File, datasetId?: string, labels?: string) {
    if (!(file instanceof File)) {
      throw new ApiError("Upload failed: only File objects allowed.");
    }
    const fd = new FormData();
    fd.append("file", file);
    if (datasetId) fd.append("dataset_id", datasetId);
    if (labels) fd.append("labels", labels);
    return upload("/api/upload-visual", fd);
  },

  async registerDataset(filename: string, storagePath: string) {
    return post("/api/register-dataset", {
      filename,
      storage_path: storagePath,
    });
  },

  async generateData(numRows: number, datasetId?: string, schema?: any) {
    const fd = new FormData();
    fd.append("num_rows", String(numRows));
    if (datasetId) fd.append("dataset_id", datasetId);
    if (schema) fd.append("schema_json", JSON.stringify(schema));
    return upload("/api/generate", fd);
  },

  async getJobStatus(jobId: string) {
    return get(`/api/job-status/${jobId}`);
  },
};

export default apiService;
