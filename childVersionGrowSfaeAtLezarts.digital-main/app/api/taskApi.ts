import { API_BASE_URL, defaultHeaders, authHeaders } from "./apiConfig";

export type TaskStatus = "completed" | "pending";

export interface Task {
  id: number;
  title: string;
  description: string;
  score: number;
  statusBar: TaskStatus;
  idenf: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChangeTaskStatus {
  message?: string;
  data: Task;
  totalScore?: number;
  idenf?: number;
}

// get tasks by idenf
export const getTaskByIdEnf = async (
  idenf: number,
  token?: string
): Promise<Task[]> => {
  const response = await fetch(`${API_BASE_URL}/task/child/${idenf}`, {
    method: "GET",
    headers: token ? authHeaders(token) : defaultHeaders,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || "Erreur lors de la récupération des tasks"
    );
  }

  return Array.isArray(data) ? data : [];
};

// update task status by task id
export const updateTaskStatus = async (
  taskId: number,
  statusBar: TaskStatus,
  token?: string
): Promise<ChangeTaskStatus> => {
  const response = await fetch(`${API_BASE_URL}/task/status/${taskId}`, {
    method: "PUT",
    headers: token ? authHeaders(token) : defaultHeaders,
    body: JSON.stringify({ statusBar }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || "Erreur lors de la mise à jour du status"
    );
  }

  return data;
};