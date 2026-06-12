import { resetAccessCache } from "@/hooks/useTrialGuard";
import axiosInstance from "@/lib/config";
import { OffreType, startSubscriptionPayment } from "@/service/paymentService";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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

const { width, height } = Dimensions.get("window");

export default function SubscriptionProtected() {
  const { t } = useTranslation();
  const router = useRouter();

  const [offers, setOffers] = useState<OffreType[]>([]);
  const [filteredOffers, setFilteredOffers] = useState<OffreType[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState("all"); // 'all', '1 mois', '6 mois', '1 an'
  const [loadingOfferId, setLoadingOfferId] = useState<number | null>(null);

  // 🔥 FETCH OFFERS FROM BACKEND
  useEffect(() => {
    fetchOffers();
  }, []);

  // Filter offers when offers change or selected duration changes
  useEffect(() => {
    filterOffers();
  }, [offers, selectedDuration]);

  // Extract fetch function for reuse
  const fetchOffers = async () => {
    try {
      const res = await axiosInstance.get("/offre");
      setOffers(res.data);
    } catch (error: any) {
      console.error("Error fetching offers:", error.message);
      Alert.alert("Erreur", "Impossible de charger les offres.");
    }
  };

  // Filter offers based on selected duration
  const filterOffers = () => {
    if (selectedDuration === "all") {
      setFilteredOffers(offers);
    } else {
      const filtered = offers.filter(
        (offer) => offer.duree === selectedDuration,
      );
      setFilteredOffers(filtered);
    }
  };

  // Handle duration selection
  const handleDurationSelect = (duration: string) => {
    setSelectedDuration(duration);
  };

  // Get button text based on duration
  const getButtonText = (duration: string) => {
    switch (duration) {
      case "1 mois":
        return "Offre 1 mois";
      case "6 mois":
        return "Offre 6 mois";
      case "1 an":
        return "Offre 1 an";
      case "all":
        return "Toutes les offres";
      default:
        return duration;
    }
  };

  // Stripe payment logic
  const handleSelectPlan = async (offer: OffreType) => {
    try {
      setLoadingOfferId(offer.id);

      /*
        BYPASS LOGIC:
        إذا العرض free، ما نمشيوش لـ Stripe.
        نخليو نفس logic القديمة.
      */
      if (Number(offer.prix) === 0) {
        Alert.alert("Succès", "Free trial activé.");
        return;
      }

      const paymentResult = await startSubscriptionPayment(offer.id);

      if (!paymentResult?.success) {
        return;
      }

      Alert.alert(
        "Succès",
        "Paiement effectué avec succès.",
        [
          {
            text: "OK",
            onPress: () => {
              resetAccessCache();
              router.replace("/(growsafe)/Home");
            },
          },
        ],
        { cancelable: false },
      );
    } catch (error: any) {
      console.error("Payment error:", error?.response?.data || error.message);

      const message =
        error?.response?.data?.message || "Impossible de démarrer le paiement.";

      Alert.alert("Erreur", message);
    } finally {
      setLoadingOfferId(null);
    }
  };

  // Add refresh handler
  const onRefresh = useCallback(async () => {
    setRefreshing(true);

    try {
      await fetchOffers();
    } catch (error: any) {
      console.error("Error refreshing offers:", error.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  return (
    <View style={styles.container}>
      {/* Title */}
      <Text style={styles.title}>
        {t("growSafe.screen.OurOffers.title") || "Our Offers"}
      </Text>

      {/* Duration Filter Button - Added under title */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => {
            // Cycle through durations: all -> 1 mois -> 6 mois -> 1 an -> all
            const durations = ["all", "1 mois", "6 mois", "1 an"];
            const currentIndex = durations.indexOf(selectedDuration);
            const nextIndex = (currentIndex + 1) % durations.length;
            handleDurationSelect(durations[nextIndex]);
          }}
        >
          <Text style={styles.filterButtonText}>
            {getButtonText(selectedDuration)}
          </Text>
          <Text style={styles.filterArrow}>▼</Text>
        </TouchableOpacity>
      </View>

      {/* Background Images */}
      <Image
        source={require("../../assets/images/ligneTwoMessenger.png")}
        style={styles.ligneTwo}
        resizeMode="contain"
      />

      <View style={styles.containerLigne}>
        <Image
          source={require("../../assets/images/ligneleftSecondeWelcome.png")}
          style={styles.ligneOne}
          resizeMode="contain"
        />
      </View>

      {/* ScrollView with RefreshControl */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#F3B39C"]}
            tintColor="#F3B39C"
            progressBackgroundColor="#FFFFFF"
          />
        }
      >
        <View style={styles.offersContainer}>
          {filteredOffers.length > 0 ? (
            filteredOffers.map((offer) => {
              const isLoading = loadingOfferId === offer.id;

              return (
                <View key={offer.id} style={styles.card}>
                  {/* Header */}
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{offer.titre}</Text>
                    <Text style={styles.cardSubtitle}>{offer.sousTitre}</Text>
                    <Text style={styles.cardEnfant}>
                      {t("growSafe.screen.OurOffers.Includes")}:
                      {offer.nbrEnfant} {t("growSafe.screen.OurOffers.child")}
                    </Text>
                  </View>

                  {/* Price */}
                  <View style={styles.priceContainer}>
                    <Text style={styles.price}>
                      ${Number(offer.prix).toFixed(2)}
                    </Text>
                    <Text style={styles.duration}>/{offer.duree}</Text>
                  </View>

                  <View style={styles.divider} />

                  {/* Attributes */}
                  <View style={styles.attributesContainer}>
                    {offer.attributs?.map((attribute, index) => (
                      <View key={index} style={styles.attributeItem}>
                        <View style={styles.attributeDot} />
                        <Text style={styles.attributeText}>{attribute}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.divider} />

                  {/* Button */}
                  <TouchableOpacity
                    style={[
                      styles.selectButton,
                      Number(offer.prix) === 0 && styles.freeButton,
                    ]}
                    disabled={isLoading}
                    onPress={() => handleSelectPlan(offer)}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#000" />
                    ) : (
                      <Text
                        style={[
                          styles.selectButtonText,
                          Number(offer.prix) === 0 && styles.freeButtonText,
                        ]}
                      >
                        {Number(offer.prix) === 0
                          ? "Start Free Trial"
                          : "Select Plan"}
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              );
            })
          ) : (
            <View style={styles.noDataContainer}>
              <Text style={styles.noDataText}>
                {selectedDuration === "all"
                  ? t("growSafe.screen.OurOffers.alert") ||
                    "No offers available at the moment. Please check back later."
                  : `No ${selectedDuration} offers available`}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3B39C",
    paddingHorizontal: width * 0.05,
  },
  title: {
    marginTop: height * 0.05,
    fontSize: width * 0.06,
    fontWeight: "bold",
    textAlign: "center",
    color: "#000",
    zIndex: 10,
  },
  filterContainer: {
    alignItems: "center",
    marginTop: height * 0.02,
    marginBottom: height * 0.01,
    zIndex: 15,
  },
  filterButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: width * 0.06,
    paddingVertical: height * 0.012,
    borderRadius: 25,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.5)",
    minWidth: width * 0.5,
  },
  filterButtonText: {
    color: "#000",
    fontSize: width * 0.04,
    fontWeight: "600",
    marginRight: width * 0.02,
  },
  filterArrow: {
    color: "#000",
    fontSize: width * 0.03,
    fontWeight: "600",
  },
  scrollView: {
    zIndex: 2,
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
    top: height * 0.1,
    right: -120,
    zIndex: 0,
    opacity: 0.8,
  },
  scrollContent: {
    paddingTop: height * 0.02,
    paddingBottom: height * 0.05,
  },
  offersContainer: {
    zIndex: 2,
  },
  cardEnfant: {
    fontSize: width * 0.04,
    color: "#d67070",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: width * 0.05,
    marginBottom: height * 0.025,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    zIndex: 3,
  },
  cardHeader: {
    marginBottom: height * 0.015,
  },
  cardTitle: {
    fontSize: width * 0.05,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: width * 0.035,
    color: "#666",
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    marginVertical: height * 0.015,
  },
  price: {
    fontSize: width * 0.08,
    fontWeight: "bold",
    color: "#000",
  },
  duration: {
    fontSize: width * 0.04,
    color: "#666",
    marginLeft: 4,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(243, 179, 156, 0.5)",
    marginVertical: height * 0.015,
  },
  attributesContainer: {
    marginBottom: height * 0.01,
  },
  attributeItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  attributeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F3B39C",
    marginRight: 12,
  },
  attributeText: {
    fontSize: width * 0.035,
    color: "#333",
    flex: 1,
  },
  selectButton: {
    backgroundColor: "#ECE378",
    borderRadius: 25,
    paddingVertical: height * 0.018,
    alignItems: "center",
    marginTop: height * 0.01,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  freeButton: {
    backgroundColor: "#F3B39C",
    borderWidth: 2,
    borderColor: "#000",
  },
  selectButtonText: {
    color: "#000",
    fontSize: width * 0.04,
    fontWeight: "bold",
  },
  freeButtonText: {
    color: "#000",
  },
  noDataContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: width * 0.05,
    marginBottom: height * 0.025,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    zIndex: 3,
    alignItems: "center",
    justifyContent: "center",
    minHeight: height * 0.2,
  },
  noDataText: {
    fontSize: width * 0.04,
    color: "#666",
    textAlign: "center",
    fontWeight: "500",
    lineHeight: 24,
  },
});
