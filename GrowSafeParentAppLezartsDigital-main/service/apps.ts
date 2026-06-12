import axiosInstance from "@/lib/config";
import { saveToken } from "../lib/TokenManager";

export const getEnfantApps = async (idenf: any): Promise<any> => {
  try {

    const response = await axiosInstance.get(`parents/apps/get-apps/${idenf}`);
    return response.data.apps;
  } catch (error) {
    console.log("Error fetching apps:", error.response.data, "eded");
  }
};

export const lockEnfantApps = async (
  packageName: string,
  password: string,
  idenf: any
): Promise<any> => {
  try {
    const response = await axiosInstance.post(`parents/apps/lock-apps/${idenf}`, {
      packageName, 
      password,
    });
    return response.data;
  } catch (error) {
    //
    console.log("Error locking app:", error);
    throw error;
  }
};


export const linkEnfantToParent = async (idp: number, idenf: number): Promise<any> => {
  try {
    const response = await axiosInstance.post(`parents/link/${idp}/${idenf}`);
    return response.data;
  } catch (error) {
    console.log("Error linking enfant to parent:", error);
  }
};