export const API_BASE_URL = "http://localhost:5008";

// default headers
export const defaultHeaders = {
  "Content-Type": "application/json",
};

// helper for authorized requests
export const authHeaders = (token: string) => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
});