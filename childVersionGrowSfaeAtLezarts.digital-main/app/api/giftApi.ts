import { API_BASE_URL, defaultHeaders, authHeaders } from "./apiConfig";

export type GiftStatus = "completed" | "pending";

export interface CreateGiftPayload {
  name: string;
  score: number;
  statusBar?: GiftStatus;
  idenf: number;
}

export interface Gift {
  id: number;
  name: string;
  score: number;
  statusBar: GiftStatus;
  idenf: number;
  createdAt?: string;
  updatedAt?: string;
  message?: string;
  updatedChildScore?: number | null;
}

const normalizeGiftData = (data: any): Gift | null => {
  if (!data) return null;

  const giftData = data?.data || data?.gift || data;

  return {
    id: giftData?.id ?? 0,
    name: giftData?.name ?? "",
    score: Number(giftData?.score ?? 0),
    statusBar: giftData?.statusBar ?? "pending",
    idenf: giftData?.idenf ?? 0,
    createdAt: giftData?.createdAt,
    updatedAt: giftData?.updatedAt,
    message: data?.message ?? "",
    updatedChildScore: data?.updatedChildScore ?? null,
  };
};

// GET gifts by child idenf
export const getGiftByIdChildApi = async (idenf: number, token?: string) => {
  const response = await fetch(`${API_BASE_URL}/gift/child/${idenf}`, {
    method: "GET",
    headers: token ? authHeaders(token) : defaultHeaders,
  });

  const data = await response.json();

  if (response.status === 404) {
    const msg = String(data?.message ?? data?.error ?? "").toLowerCase();
    if (msg.includes("no gifts")) {
      return [];
    }
  }

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || "Erreur lors de la récupération des gifts de l'enfant"
    );
  }

  return Array.isArray(data) ? data.map(normalizeGiftData) : [];
};

// UPDATE gift
export const updateGiftApi = async (
  id: number,
  payload: Partial<CreateGiftPayload>,
  token?: string
) => {
  const response = await fetch(`${API_BASE_URL}/gift/${id}`, {
    method: "PUT",
    headers: token ? authHeaders(token) : defaultHeaders,
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || "Erreur lors de la mise à jour du gift"
    );
  }

  return normalizeGiftData(data);
};

// DELETE gift
export const deleteGiftApi = async (id: number, token?: string) => {
  const response = await fetch(`${API_BASE_URL}/gift/${id}`, {
    method: "DELETE",
    headers: token ? authHeaders(token) : defaultHeaders,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.message || data?.error || "Erreur lors de la suppression du gift"
    );
  }

  return data;
};