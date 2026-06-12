import { FontAwesome } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  ActiveSubscriptionType,
  cancelSubscriptionNowApi,
  fetchActiveSubscriptionApi,
  fetchLatestSubscriptionApi,
  fetchParentPaymentsApi,
  getStoredParentId,
  PaymentType,
} from "@/service/paymentService";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
const { width, height } = Dimensions.get("window");
const scaleWidth = screenWidth / 375;
const scaleHeight = screenHeight / 812;
const scale = Math.min(scaleWidth, scaleHeight);
const responsiveSize = (size: number) => Math.round(size * scale);

export default function Subscription() {
  const [activeSubscription, setActiveSubscription] =
    useState<ActiveSubscriptionType | null>(null);

  const [latestSubscription, setLatestSubscription] =
    useState<ActiveSubscriptionType | null>(null);

  const [paymentHistory, setPaymentHistory] = useState<PaymentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { t } = useTranslation();

  useEffect(() => {
    loadSubscriptionData();
  }, []);

  const formatDate = (date?: string | null) => {
    if (!date) return "En cours";

    const d = new Date(date);

    if (Number.isNaN(d.getTime())) return "En cours";

    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatPaymentDate = (date?: string | null) => {
    if (!date) return "--/--/----";

    const d = new Date(date);

    if (Number.isNaN(d.getTime())) return "--/--/----";

    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatPrice = (amount?: number, currency?: string) => {
    if (amount === undefined || amount === null) return "--";

    const finalCurrency = currency || "eur";

    return `${Number(amount).toFixed(2)} ${finalCurrency.toUpperCase()}`;
  };

  const getPaymentStatusLabel = (status: string) => {
    if (status === "paid") return "Payée";
    if (status === "pending") return "En attente";
    if (status === "failed") return "Configuration requise";
    if (status === "cancelled") return "Annulée";

    return status;
  };

  const getSubscriptionStatusText = (subscription?: ActiveSubscriptionType | null) => {
    if (!subscription) return "Aucun abonnement actif";

    if (subscription.status === "active") {
      return `${t("growSafe.screen.Subscription.billingTextCardOne")}: ${formatDate(
        subscription.endDate
      )}`;
    }

    if (subscription.status === "cancelled") {
      return `Abonnement annulé le: ${formatDate(subscription.endDate)}`;
    }

    if (subscription.status === "incomplete") {
      return "Abonnement incomplet";
    }

    if (subscription.status === "expired") {
      return `Abonnement expiré le: ${formatDate(subscription.endDate)}`;
    }

    return "Aucun abonnement actif";
  };

  const loadSubscriptionData = async () => {
    try {
      const parentId = await getStoredParentId();

      if (!parentId) {
        Alert.alert("Erreur", "Parent ID introuvable.");
        return;
      }

      const [active, latest, payments] = await Promise.all([
        fetchActiveSubscriptionApi(parentId),
        fetchLatestSubscriptionApi(parentId),
        fetchParentPaymentsApi(parentId),
      ]);

      setActiveSubscription(active);
      setLatestSubscription(latest);
      setPaymentHistory(payments);
    } catch (error: any) {
      console.error(
        "Subscription load error:",
        error?.response?.data || error.message
      );

      Alert.alert(
        "Erreur",
        error?.response?.data?.message ||
          "Impossible de charger les informations d’abonnement."
      );
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await loadSubscriptionData();
    } finally {
      setRefreshing(false);
    }
  }, []);

  const handleCancelSubscription = async () => {
    Alert.alert(
      "Confirmation",
      "Voulez-vous vraiment annuler l’abonnement ? Après l’annulation, vous pourrez choisir une nouvelle offre.",
      [
        {
          text: "Non",
          style: "cancel",
        },
        {
          text: "Oui",
          style: "destructive",
          onPress: async () => {
            try {
              setCancelLoading(true);

              const parentId = await getStoredParentId();

              if (!parentId) {
                Alert.alert("Erreur", "Parent ID introuvable.");
                return;
              }

              await cancelSubscriptionNowApi(parentId);

              Alert.alert(
                "Succès",
                "L’abonnement a été annulé. Vous pouvez maintenant choisir une nouvelle offre."
              );

              await loadSubscriptionData();
            } catch (error: any) {
              console.error(
                "Cancel subscription error:",
                error?.response?.data || error.message
              );

              Alert.alert(
                "Erreur",
                error?.response?.data?.message ||
                  "Impossible d’annuler l’abonnement."
              );
            } finally {
              setCancelLoading(false);
            }
          },
        },
      ]
    );
  };

  const displayedSubscription = activeSubscription || latestSubscription;
  const currentOffer = displayedSubscription?.offre;
  const isActive = activeSubscription?.status === "active";

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Image
        source={require("../../../assets/images/ligneTwoMessenger.png")}
        style={styles.ligneTwo}
        resizeMode="contain"
      />

      <View style={styles.containerLigne}>
        <Image
          source={require("../../../assets/images/ligneleftSecondeWelcome.png")}
          style={styles.ligneOne}
          resizeMode="contain"
        />
      </View>

      <ScrollView
        style={{ width: "100%" }}
        contentContainerStyle={{ alignItems: "center" }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#F3B39C"]}
            tintColor="#F3B39C"
          />
        }
      >
        <View style={styles.cardsContainer}>
          <View style={styles.card}>
            <Text style={styles.title}>
              {currentOffer?.titre ||
                t("growSafe.screen.Subscription.titleCardOne")}
            </Text>

            <Text style={styles.subtitle}>
              {t("growSafe.screen.Subscription.subTtitleCardOne")}:{" "}
              {currentOffer?.duree || "aucun abonnement"}
            </Text>

            <Text style={styles.price}>
              {currentOffer
                ? `${Number(currentOffer.prix).toFixed(2)} ${
                    currentOffer.devise?.toUpperCase() || "EUR"
                  } / ${currentOffer.duree}`
                : "0.00 EUR"}
            </Text>

            <View style={styles.separator} />

            <Text style={styles.billingText}>
              {getSubscriptionStatusText(displayedSubscription)}
            </Text>

            <TouchableOpacity
              style={[
                styles.cancelButton,
                (!isActive || cancelLoading) && { opacity: 0.6 },
              ]}
              disabled={!isActive || cancelLoading}
              onPress={handleCancelSubscription}
            >
              {cancelLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.cancelButtonText}>
                  {t("growSafe.screen.Subscription.cancelButCardOne")}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.buyButton}
              onPress={() => router.push("./OurOffers")}
            >
              <Text style={styles.buyButtonText}>
                {t("growSafe.screen.Subscription.buyButCardOne")}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.card, styles.historyCard]}>
            <Text style={styles.historyTitle}>
              {t("growSafe.screen.Subscription.titleCardTwo")}
            </Text>

            <Text style={styles.historySubtitle}>
              {paymentHistory.length}{" "}
              {t("growSafe.screen.Subscription.historySubtitleCardTwo")}
            </Text>

            {paymentHistory.length > 0 ? (
              paymentHistory.map((payment, index) => {
                const isPaid = payment.status === "paid";

                return (
                  <View key={payment.id} style={styles.paymentRow}>
                    <View style={styles.paymentInfo}>
                      <Text style={styles.paymentTitle}>
                        {t("growSafe.screen.Subscription.transactionCardTwo")}:
                        #{String(index + 1).padStart(2, "0")}
                      </Text>

                      <Text style={styles.paymentDate}>
                        {formatPaymentDate(payment.paidAt || payment.createdAt)}
                      </Text>

                      <View
                        style={[
                          styles.statusContainer,
                          isPaid ? styles.statusPaid : styles.statusRequired,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            isPaid
                              ? styles.statusTextPaid
                              : styles.statusTextRequired,
                          ]}
                        >
                          {getPaymentStatusLabel(payment.status)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.paymentRight}>
                      <Text style={styles.paymentPrice}>
                        {formatPrice(payment.amount, payment.currency)}
                      </Text>

                      <TouchableOpacity style={styles.downloadButton}>
                        <FontAwesome
                          name="download"
                          size={responsiveSize(18)}
                          color="#666666"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            ) : (
              <Text style={styles.noPaymentText}>
                Aucun paiement disponible.
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#F3B39C",
    justifyContent: "center",
  },
  containerLigne: {
    position: "absolute",
    left: 0,
    top: height * 0.2,
    zIndex: 0,
  },
  ligneOne: {
    width: width * 1.2,
    height: height * 0.9,
    marginLeft: -width * 0.3,
    opacity: 0.8,
  },
  ligneTwo: {
    width: width * 0.9,
    height: height * 0.9,
    position: "absolute",
    alignSelf: "flex-end",
    top: height * 0.2,
    right: -120,
    zIndex: 0,
    opacity: 0.8,
  },
  cardsContainer: {
    width: width * 0.9,
    marginTop: responsiveSize(40),
    zIndex: 1,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: responsiveSize(16),
    padding: responsiveSize(24),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginBottom: responsiveSize(20),
  },
  historyCard: {
    marginBottom: responsiveSize(40),
  },
  title: {
    fontSize: responsiveSize(24),
    fontWeight: "700",
    color: "#333333",
    marginBottom: responsiveSize(4),
  },
  subtitle: {
    fontSize: responsiveSize(14),
    color: "#666666",
    marginBottom: responsiveSize(16),
  },
  price: {
    fontSize: responsiveSize(28),
    fontWeight: "700",
    color: "#F3B39C",
    marginBottom: responsiveSize(20),
  },
  separator: {
    height: 1,
    backgroundColor: "#EEEEEE",
    marginVertical: responsiveSize(16),
  },
  billingText: {
    fontSize: responsiveSize(14),
    color: "#666666",
    textAlign: "center",
    marginBottom: responsiveSize(24),
  },
  cancelButton: {
    backgroundColor: "#FF6B6B",
    borderWidth: 1,
    borderColor: "#FF6B6B",
    borderRadius: responsiveSize(8),
    paddingVertical: responsiveSize(12),
    alignItems: "center",
    marginBottom: 10,
  },
  cancelButtonText: {
    fontSize: responsiveSize(14),
    fontWeight: "600",
    color: "#ffff",
  },
  buyButton: {
    backgroundColor: "#ECE378",
    borderWidth: 1,
    borderColor: "#ECE378",
    borderRadius: responsiveSize(8),
    paddingVertical: responsiveSize(12),
    alignItems: "center",
  },
  buyButtonText: {
    fontSize: responsiveSize(14),
    fontWeight: "600",
    color: "#333333",
  },
  historyTitle: {
    fontSize: responsiveSize(20),
    fontWeight: "700",
    color: "#333333",
    marginBottom: responsiveSize(4),
  },
  historySubtitle: {
    fontSize: responsiveSize(14),
    color: "#666666",
    marginBottom: responsiveSize(20),
  },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingVertical: responsiveSize(12),
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  paymentInfo: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: responsiveSize(16),
    fontWeight: "600",
    color: "#333333",
    marginBottom: responsiveSize(4),
  },
  paymentDate: {
    fontSize: responsiveSize(12),
    color: "#666666",
    marginBottom: responsiveSize(6),
  },
  statusContainer: {
    alignSelf: "flex-start",
    paddingHorizontal: responsiveSize(8),
    paddingVertical: responsiveSize(4),
    borderRadius: responsiveSize(4),
  },
  statusPaid: {
    backgroundColor: "#E8F5E9",
  },
  statusRequired: {
    backgroundColor: "#FFF3E0",
  },
  statusText: {
    fontSize: responsiveSize(11),
    fontWeight: "600",
  },
  statusTextPaid: {
    color: "#2E7D32",
  },
  statusTextRequired: {
    color: "#EF6C00",
  },
  paymentRight: {
    alignItems: "flex-end",
    marginLeft: responsiveSize(16),
  },
  paymentPrice: {
    fontSize: responsiveSize(16),
    fontWeight: "700",
    color: "#333333",
    marginBottom: responsiveSize(8),
  },
  downloadButton: {
    padding: responsiveSize(4),
  },
  noPaymentText: {
    fontSize: responsiveSize(14),
    color: "#666666",
    textAlign: "center",
    marginTop: responsiveSize(10),
  },
});