import { API_BASE_URL, defaultHeaders, authHeaders } from "./apiConfig";

export interface CreateEnfantPayload {
  nom: string;
  prenom: string;
  email: string;
  motpasse: string;
  ip?: string;
  idp?: number | null;
  image?: string | null;
  uniqueCode?: string;
  score: number;
}

export interface LoginEnfantPayload {
  email: string;
  motpasse: string;
  ip?: string;
}

const cleanUniqueCode = (value: any) => {
  if (value === null || value === undefined) return "";

  const stringValue = String(value).trim();

  if (
    stringValue === "" ||
    stringValue === "0" ||
    stringValue.toLowerCase() === "null" ||
    stringValue.toLowerCase() === "undefined"
  ) {
    return "";
  }

  return stringValue;
};

const normalizeEnfantData = (data: any) => {
  if (!data) return null;

  const enfantData = data?.enfant || data?.user || data;

  return {
    idenf: enfantData?.idenf ?? enfantData?.id ?? 0,
    nom: enfantData?.nom ?? "",
    prenom: enfantData?.prenom ?? "",
    email: enfantData?.email ?? "",
    image: enfantData?.image ?? null,
    motpasse: enfantData?.motpasse ?? "",
    ip: enfantData?.ip ?? "",
    idp: enfantData?.idp ?? 0,
    score: enfantData?.score ?? data?.score ?? 0,
    uniqueCode: cleanUniqueCode(
      enfantData?.uniqueCode ??
        enfantData?.uniquecode ??
        data?.uniqueCode ??
        data?.uniquecode
    ),
    token: data?.token ?? enfantData?.token ?? "",
    message: data?.message ?? "",
  };
};

export const createEnfantApi = async (payload: CreateEnfantPayload) => {
  const response = await fetch(`${API_BASE_URL}/enfants`, {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la création du compte");
  }

  return normalizeEnfantData(data);
};

// LOGIN child
export const loginEnfantApi = async (payload: LoginEnfantPayload) => {
  const response = await fetch(`${API_BASE_URL}/enfants/login`, {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    
    throw new Error(data?.error || "Erreur lors de la connexion");
  }

  return normalizeEnfantData(data);
};

// GET child by id with token
export const getEnfantByIdApi = async (idenf: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/enfants/${idenf}`, {
    method: "GET",
    headers: authHeaders(token),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la récupération de l'enfant");
  }

  return normalizeEnfantData(data);
};

// UPDATE child with token
export const updateEnfantApi = async (
  idenf: number,
  payload: Partial<CreateEnfantPayload>,
  token: string
) => {
  const response = await fetch(`${API_BASE_URL}/enfants/${idenf}`, {
    method: "PUT",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la mise à jour de l'enfant");
  }

  return normalizeEnfantData(data);
};

// DELETE child with token
export const deleteEnfantApi = async (idenf: number, token: string) => {
  const response = await fetch(`${API_BASE_URL}/enfants/${idenf}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la suppression de l'enfant");
  }

  return data;
};

// GET parent id by child id with token
export const getParentIdByEnfantIdApi = async (idenf: number, token: string) => {
  const response = await fetch(
    `${API_BASE_URL}/enfants/getParentIdByEnfantId/${idenf}`,
    {
      method: "GET",
      headers: authHeaders(token),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la récupération du parent");
  }

  return data;
};

// this route is public in your backend
export const getAllChildByIdParentApi = async (idp: number) => {
  const response = await fetch(`${API_BASE_URL}/enfants/getAllChildByIdParent/${idp}`, {
    method: "GET",
    headers: defaultHeaders,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la récupération des enfants");
  }

  return Array.isArray(data) ? data.map(normalizeEnfantData) : data;
};
////////////////
export const updateEnfantScoreApi = async (
  idenf: number,
  score: number,
  token?: string
) => {
  const response = await fetch(`${API_BASE_URL}/enfants/score/${idenf}`, {
    method: "PUT",
    headers: token ? authHeaders(token) : defaultHeaders,
    body: JSON.stringify({ score }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Erreur lors de la mise à jour du score");
  }

  return normalizeEnfantData(data);
};
//////////////////////////////////////////////////////////////////////////////

export const forgotPasswordChildApi = async (email: string) => {
  const response = await fetch(`${API_BASE_URL}/enfants/forget-passwordChild`, {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify({ email }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Échec de l'envoi du code");
  }

  return data;
};

export const verifyResetCodeChildApi = async (email: string, code: string) => {
  const response = await fetch(`${API_BASE_URL}/enfants/verifyResetCodeChild`, {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify({ email, code }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data?.error || "Code invalide ou expiré");
  }

  return data;
};

export const resetPasswordChildApi = async (
  email: string,
  code: string,
  newPassword: string
) => {
  const response = await fetch(`${API_BASE_URL}/enfants/reset-passwordChild`, {
    method: "POST",
    headers: defaultHeaders,
    body: JSON.stringify({
      email,
      code,
      newPassword,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data?.error || "Échec de la réinitialisation du mot de passe"
    );
  }

  return data;
};