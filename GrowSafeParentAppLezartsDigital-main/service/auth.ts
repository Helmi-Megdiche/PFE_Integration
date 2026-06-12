import axiosInstance from "@/lib/config";
import * as SecureStore from "expo-secure-store";
import {
  deleteToken,
  getUserId as getUserIdFromStorage,
  saveToken,
} from "../lib/TokenManager";

export interface LoginRequest {
  email: string;
  motpasse: string;
}

export interface SignupRequest {
  nom: string;
  prenom: string;
  image?: string;
  email: string;
  motpasse: string;
  phoneNumber: string;
  pushToken?: string;
}

export interface AuthResponse {
  idp: string;
  nom: string;
  prenom: string;
  image: string;
  email: string;
  motpasse: string;
  phoneNumber: string;
  token?: string;
  message?: string;
}

// Helper function to save user ID
const saveUserId = async (userId: string) => {
  await SecureStore.setItemAsync("userId", userId);
};

export const login = async (data: any) => {
  const res = await axiosInstance.post("parents/login", data);

  if (res.data.token) {
    await saveToken(res.data.token);

    // Save user ID for future use
    if (res.data.parent?.idp) {
      await saveUserId(res.data.parent.idp.toString());
    }
  }

  return {
    parent: res.data.parent,
    token: res.data.token,
  };
};

// Logout function
export const logout = async (): Promise<void> => {
  try {
    await deleteToken();
    await SecureStore.deleteItemAsync("userId");
    console.log("Logout successful");
  } catch (error) {
    console.error("Error during logout:", error);
    throw error;
  }
};

// Get current user profile
export const getCurrentUser = async (): Promise<AuthResponse> => {
  try {
    // Get user ID from storage
    const userId = await getUserIdFromStorage();

    if (!userId) {
      throw new Error("No user ID found");
    }

    // Fetch user data using the ID
    const response = await axiosInstance.get(`parents/${userId}`);
    return response.data;
  } catch (error) {
    console.error("Error getting current user:", error);
    throw error;
  }
};

// Helper function to decode JWT token if needed
export const decodeToken = (token: string): any => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");

    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map(function (c) {
          return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join(""),
    );

    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error("Error decoding token:", error);
    return null;
  }
};

export const CreateEnfant = async (data: any) => {
  try {
    const response = await axiosInstance.post("enfants", data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateParent = async (data: any) => {
  try {
    const response = await axiosInstance.put(`parents/${data.idp}`, data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateEnfant = async (data: any, idenf: any) => {
  try {
    const response = await axiosInstance.put(`enfants/${idenf}`, data);
    return response.data;
  } catch (error: any) {
    console.log(error?.response?.data || error?.message);
    throw error;
  }
};

export const getEnfantById = async (id: any) => {
  try {
    const response = await axiosInstance.get(`enfants/${id}`);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updatePushToken = async (
  idp: string,
  pushToken: string,
): Promise<any> => {
  try {
    const response = await axiosInstance.put(`parents/pushToken/${idp}`, {
      pushToken,
    });

    return response.data;
  } catch (error) {
    console.error("Error updating push token:", error);
    throw error;
  }
};

export const deleteParent = async (idp: string): Promise<any> => {
  try {
    const response = await axiosInstance.delete(`parents/${idp}`);
    return response.data;
  } catch (error) {
    console.error("Error deleting parent:", error);
    throw error;
  }
};

export const signup = async (data: any) => {
  const res = await axiosInstance.post("parents", data);

  if (res.data.token) {
    await saveToken(res.data.token);

    // Save user ID for future use
    if (res.data.parent?.idp) {
      await saveUserId(res.data.parent.idp.toString());
    }
  }

  return {
    parent: res.data.parent,
    token: res.data.token,
  };
};

// Get parent by ID
export const getParentById = async (idp: string): Promise<any> => {
  try {
    const response = await axiosInstance.get(`parents/${idp}`);
    return response.data;
  } catch (error) {
    console.error("Error fetching parent:", error);
    throw error;
  }
};

export const completeLogout = async (): Promise<void> => {
  try {
    // Clear token storage
    await logout();
  } catch (error) {
    console.error("Error during complete logout:", error);
    throw error;
  }
};

/// add forget logic
// Forget Password - send reset code
export const forgotPassword = async (email: string): Promise<any> => {
  try {
    const response = await axiosInstance.post("parents/forget-password", {
      email,
    });

    return response.data;
  } catch (error: any) {
    console.error(
      "Forgot password error:",
      error?.response?.data || error?.message,
    );
    throw error?.response?.data || error;
  }
};

// Verify reset code
export const verifyResetCode = async (
  email: string,
  code: string,
): Promise<any> => {
  try {
    const response = await axiosInstance.post("parents/verifyResetCode", {
      email,
      code,
    });

    return response.data;
  } catch (error: any) {
    console.error(
      "Verify reset code error:",
      error?.response?.data || error?.message,
    );
    throw error?.response?.data || error;
  }
};

// Reset password with code
export const resetPasswordWithCode = async (
  email: string,
  code: string,
  newPassword: string,
): Promise<any> => {
  try {
    const response = await axiosInstance.post("parents/reset-password", {
      email,
      code,
      newPassword,
    });

    return response.data;
  } catch (error: any) {
    console.error(
      "Reset password error:",
      error?.response?.data || error?.message,
    );
    throw error?.response?.data || error;
  }
};
