import axiosInstance from "@/lib/config";
import { getUserId } from "@/lib/TokenManager";
import {
  initPaymentSheet,
  presentPaymentSheet,
} from "@stripe/stripe-react-native/src/functions";
import { Alert } from "react-native";

export type OffreType = {
  id: number;
  titre: string;
  sousTitre: string;
  nbrEnfant: number;
  attributs: string[];
  prix: number;
  devise?: string;
  duree: "1 mois" | "6 mois" | "1 an";
  isActive?: boolean;
};

export type PaymentType = {
  id: number;
  parentId: number;
  offreId: number;
  userName: string;
  userLastName: string;
  userEmail: string;
  offreTitle: string;
  nbrEnfant: number;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "cancelled";
  stripeSessionId?: string;
  stripeSubscriptionId?: string;
  stripeInvoiceId?: string;
  stripePaymentIntentId?: string;
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type ActiveSubscriptionType = {
  id: number;
  parentId: number;
  offreId: number;
  paymentId: number;
  stripeSubscriptionId: string;
  nbrEnfantMax: number;
  startDate: string;
  endDate: string | null;
  status: "active" | "expired" | "cancelled" | "incomplete";
  cancelAtPeriodEnd: boolean;
  offre?: OffreType;
  payment?: PaymentType;
  createdAt?: string;
  updatedAt?: string;
};

type PaymentSheetSubscriptionResponse = {
  message: string;
  paymentId: number;
  subscriptionId: string;
  paymentIntentClientSecret: string;
  customerId: string;
  customerEphemeralKeySecret: string;
  publishableKey?: string;
};

export const getStoredParentId = async (): Promise<number | null> => {
  const userId = await getUserId();

  if (!userId) return null;

  const parentId = Number(userId);

  if (Number.isNaN(parentId) || parentId <= 0) {
    return null;
  }

  return parentId;
};

export const createPaymentSheetSubscriptionApi = async (
  parentId: number,
  offreId: number,
): Promise<PaymentSheetSubscriptionResponse> => {
  const res = await axiosInstance.post(
    "/payments/create-payment-sheet-subscription",
    {
      parentId,
      offreId,
    },
  );

  return res.data;
};

export const confirmPaymentSheetSubscriptionApi = async (
  parentId: number,
  paymentId: number,
  subscriptionId: string,
) => {
  const res = await axiosInstance.post(
    "/payments/confirm-payment-sheet-subscription",
    {
      parentId,
      paymentId,
      subscriptionId,
    },
  );

  return res.data;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const startSubscriptionPayment = async (offreId: number) => {
  const parentId = await getStoredParentId();

  if (!parentId) {
    Alert.alert(
      "Erreur",
      "Parent ID introuvable. Connectez-vous encore une fois.",
    );

    return {
      success: false,
      cancelled: false,
    };
  }

  const data = await createPaymentSheetSubscriptionApi(parentId, offreId);

  const { error: initError } = await initPaymentSheet({
    merchantDisplayName: "GrowSafe",
    customerId: data.customerId,
    customerEphemeralKeySecret: data.customerEphemeralKeySecret,
    paymentIntentClientSecret: data.paymentIntentClientSecret,
    allowsDelayedPaymentMethods: false,
    returnURL: "appversionparent://stripe-redirect",
  });

  if (initError) {
    console.error("Init PaymentSheet error:", initError);

    Alert.alert("Erreur", initError.message || "Erreur initialisation Stripe.");

    return {
      success: false,
      cancelled: false,
    };
  }

  const { error: presentError } = await presentPaymentSheet();

  if (presentError) {
    if (presentError.code === "Canceled") {
      console.log("Payment canceled by user");

      return {
        success: false,
        cancelled: true,
      };
    }

    console.error("Present PaymentSheet error:", presentError);

    Alert.alert("Erreur", presentError.message || "Paiement échoué.");

    return {
      success: false,
      cancelled: false,
    };
  }

  let confirmResult: any = null;

  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      confirmResult = await confirmPaymentSheetSubscriptionApi(
        parentId,
        data.paymentId,
        data.subscriptionId,
      );

      if (confirmResult?.success === true) {
        break;
      }
    } catch (error: any) {
      console.log(
        `Confirm subscription attempt ${attempt} failed:`,
        error?.response?.data || error?.message,
      );

      if (attempt === 5) {
        throw error;
      }

      await sleep(1500);
    }
  }

  return {
    success: true,
    cancelled: false,
    paymentId: data.paymentId,
    subscriptionId: data.subscriptionId,
    confirmResult,
  };
};

export const fetchParentPaymentsApi = async (
  parentId: number,
): Promise<PaymentType[]> => {
  const res = await axiosInstance.get(`/payments/parent/${parentId}`);
  return res.data;
};

export const fetchActiveSubscriptionApi = async (
  parentId: number,
): Promise<ActiveSubscriptionType | null> => {
  try {
    const res = await axiosInstance.get(
      `/payments/parent/${parentId}/active-offre`,
    );

    return res.data;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return null;
    }

    throw error;
  }
};

export const fetchLatestSubscriptionApi = async (
  parentId: number,
): Promise<ActiveSubscriptionType | null> => {
  try {
    const res = await axiosInstance.get(
      `/payments/parent/${parentId}/latest-offre`,
    );

    return res.data;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      return null;
    }

    throw error;
  }
};

export const cancelSubscriptionApi = async (parentId: number) => {
  const res = await axiosInstance.patch(
    `/payments/parent/${parentId}/cancel-subscription`,
  );

  return res.data;
};

export const cancelSubscriptionNowApi = async (parentId: number) => {
  const res = await axiosInstance.delete(
    `/payments/parent/${parentId}/cancel-subscription-now`,
  );

  return res.data;
};
