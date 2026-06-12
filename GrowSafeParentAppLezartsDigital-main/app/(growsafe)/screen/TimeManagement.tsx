import axiosInstance from "@/lib/config";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import NavBar from "./NavBar";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
const SELECTED_CHILD_KEY = "selected_child_for_task";

export default function TimeManagement() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();

  const paramIdenf = useMemo(() => {
    const rawId = Array.isArray(params?.idenf)
      ? params.idenf[0]
      : params?.idenf;
    const parsed = Number(rawId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [params]);

  const [normalizedIdenf, setNormalizedIdenf] = useState<number | null>(
    paramIdenf,
  );
  const [apps, setApps] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    count: 0,
    totalTimeMs: 0,
    totalTimeFormatted: "0min",
    usagePermission: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadId = async () => {
      if (paramIdenf) {
        setNormalizedIdenf(paramIdenf);
        return;
      }

      try {
        const storedChild = await AsyncStorage.getItem(SELECTED_CHILD_KEY);

        if (storedChild) {
          const parsed = JSON.parse(storedChild);
          const storedId = Number(
            parsed?.idenf ??
              parsed?.id ??
              parsed?.raw?.idenf ??
              parsed?.raw?.id,
          );

          if (Number.isFinite(storedId) && storedId > 0) {
            setNormalizedIdenf(storedId);
            return;
          }
        }

        setNormalizedIdenf(null);
      } catch (e) {
        console.log("Error reading selected child:", e);
        setNormalizedIdenf(null);
      }
    };

    loadId();
  }, [paramIdenf]);

  const formatMillis = (ms: number) => {
    if (!ms || ms <= 0) return "0min";

    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) return `${hours}h ${minutes}min`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  };

  const shortLabel = (name: string) => {
    if (!name) return "App";
    return name.length <= 3 ? name : name.slice(0, 3);
  };

  const fetchTimeManagement = async () => {
    try {
      setLoading(true);
      setError("");

      if (!normalizedIdenf) {
        setApps([]);
        setSummary({
          count: 0,
          totalTimeMs: 0,
          totalTimeFormatted: "0min",
          usagePermission: false,
        });
        setError("Invalid child id");
        return;
      }

      const res = await axiosInstance.get(
        `/parents/timemanagment/${normalizedIdenf}`,
      );

      console.log("TimeManagement API response:", res.data);

      const responseData = res.data || {};
      const apiApps = Array.isArray(responseData.data) ? responseData.data : [];

      const mappedApps = apiApps.map((item: any, index: number) => ({
        id: index + 1,
        name: item.appName || "Unknown App",
        packageName: item.packageName || "",
        profilePic: item.iconBase64
          ? { uri: `data:image/png;base64,${item.iconBase64}` }
          : null,
        timeUsed: item.formattedTime || formatMillis(item.totalTimeMs || 0),
        totalTimeMs: Number(item.totalTimeMs || 0),
      }));

      const totalTimeMs = mappedApps.reduce(
        (sum, app) => sum + Number(app.totalTimeMs || 0),
        0,
      );

      setApps(mappedApps);
      setSummary({
        count: Number(responseData.count || mappedApps.length),
        totalTimeMs,
        totalTimeFormatted: formatMillis(totalTimeMs),
        usagePermission: !!responseData.usagePermission,
      });
    } catch (err: any) {
      const backendError =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to fetch time management";

      console.error(
        "Failed to fetch time management:",
        err?.response?.data || err?.message || err,
      );

      setApps([]);
      setSummary({
        count: 0,
        totalTimeMs: 0,
        totalTimeFormatted: "0min",
        usagePermission: false,
      });
      setError(backendError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTimeManagement();
    const interval = setInterval(() => {
      fetchTimeManagement();
    }, 40000);

    return () => clearInterval(interval);
  }, [normalizedIdenf]);

  const chartData = useMemo(() => {
    const topApps = [...apps]
      .sort((a, b) => b.totalTimeMs - a.totalTimeMs)
      .slice(0, 7);

    return topApps.map((item) => ({
      day: shortLabel(item.name),
      time: Number((item.totalTimeMs / 3600000).toFixed(1)),
    }));
  }, [apps]);

  const maxTime =
    chartData.length > 0
      ? Math.max(...chartData.map((item) => item.time), 1)
      : 1;

  const chartHeight = screenHeight * 0.15;

  const controlIcons = [
    { id: 5, name: "stats-chart-outline", label: "Statistiques" },
  ];

  const handleAppPress = (appId: number) => {
    console.log(`App ${appId} pressed`);
  };

  const handleBackPress = () => {
    console.log("Back button pressed");
  };

  return (
    <View style={Styles.container}>
      <View style={Styles.background} />

      <Image
        source={require("../../../assets/images/ligneOneMessenger.png")}
        style={Styles.backgroundLine1}
      />

      <Image
        source={require("../../../assets/images/ligneTwoMessenger.png")}
        style={Styles.backgroundLine2}
      />

      <View style={Styles.navbarContainer}>
        <NavBar />
      </View>

      <TouchableOpacity style={Styles.backButton} onPress={handleBackPress}>
        <Link href="./ControllePage">
          <Ionicons name="arrow-back" size={28} color="#000000" />
        </Link>
      </TouchableOpacity>

      <View style={Styles.fixedContent}>
        <View style={Styles.titleContainer}>
          <Text style={Styles.titleText}>
            {t("growSafe.screen.TimeManagement.title")}
          </Text>
          <Text style={Styles.subtitleText}>
            {t("growSafe.screen.TimeManagement.subtitle")}
          </Text>
        </View>

        <View style={Styles.summaryCard}>
          <Text style={Styles.summaryTitle}>
            {t("growSafe.screen.TimeManagement.summaryTitle")}
          </Text>
          <View style={Styles.summaryRow}>
            <View style={Styles.summaryItem}>
              <Text style={Styles.summaryNumber}>{summary.count}</Text>
              <Text style={Styles.summaryText}>
                {t("growSafe.screen.TimeManagement.appsText")}
              </Text>
            </View>
            <View style={Styles.summaryDivider} />
            <View style={Styles.summaryItem}>
              <Text style={Styles.summaryNumber}>
                {summary.totalTimeFormatted}
              </Text>
              <Text style={Styles.summaryText}>
                {t("growSafe.screen.TimeManagement.totalTimeText")}
              </Text>
            </View>
          </View>
        </View>

        <View style={Styles.chartContainer}>
          <View style={Styles.chartHeader}>
            <Text style={Styles.chartTitle}>
              {t("growSafe.screen.TimeManagement.appsText")}
            </Text>
            <Text style={Styles.chartSubtitle}>
              {t("growSafe.screen.TimeManagement.chartSubtitle")}
            </Text>
          </View>

          <View style={Styles.chartContent}>
            <View style={Styles.chartBarsContainer}>
              {chartData.length > 0 ? (
                chartData.map((item, index) => {
                  const barHeight = (item.time / maxTime) * (chartHeight - 40);
                  return (
                    <View key={index} style={Styles.chartColumn}>
                      <View style={Styles.chartBarWrapper}>
                        <View
                          style={[Styles.chartBar, { height: barHeight }]}
                        />
                      </View>
                      <Text style={Styles.chartDayLabel}>{item.day}</Text>
                      <Text style={Styles.chartTimeLabel}>
                        {item.time.toFixed(1)}h
                      </Text>
                    </View>
                  );
                })
              ) : (
                <View
                  style={{
                    width: "100%",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={Styles.chartSubtitle}>
                    {loading ? "Loading..." : "No usage data"}
                  </Text>
                </View>
              )}
            </View>

            <View style={Styles.chartLegend}>
              <View style={Styles.legendItem}>
                <View
                  style={[Styles.legendColor, { backgroundColor: "#EF7E56" }]}
                />
                <Text style={Styles.legendText}>
                  {t("growSafe.screen.TimeManagement.screenTimeLegend")}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>

      <View style={Styles.scrollableContentContainer}>
        <View style={Styles.whiteBackgroundTop} />
        <View style={Styles.scrollableContent}>
          <ScrollView
            style={Styles.appsScrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={Styles.appsScrollContent}
          >
            <View style={Styles.appsList}>
              {loading && (
                <View style={{ alignItems: "center", paddingVertical: 20 }}>
                  <ActivityIndicator size="large" color="#EF7E56" />
                  <Text style={{ marginTop: 10, color: "#666" }}>
                    Loading...
                  </Text>
                </View>
              )}

              {!loading && !!error && (
                <View style={{ alignItems: "center", paddingVertical: 20 }}>
                  <Text
                    style={{
                      color: "#F44336",
                      fontWeight: "bold",
                      textAlign: "center",
                    }}
                  >
                    {error}
                  </Text>
                </View>
              )}

              {!loading && !error && !summary.usagePermission && (
                <View style={{ alignItems: "center", paddingVertical: 20 }}>
                  <Text style={{ color: "#666", textAlign: "center" }}>
                    Usage Access permission is not allowed on child device
                  </Text>
                </View>
              )}

              {!loading &&
                !error &&
                summary.usagePermission &&
                apps.length === 0 && (
                  <View style={{ alignItems: "center", paddingVertical: 20 }}>
                    <Text style={{ color: "#666", textAlign: "center" }}>
                      No usage data found
                    </Text>
                  </View>
                )}

              {!loading &&
                !error &&
                apps.map((app) => (
                  <TouchableOpacity
                    key={app.id}
                    style={Styles.appCard}
                    onPress={() => handleAppPress(app.id)}
                    activeOpacity={0.7}
                  >
                    {app.profilePic ? (
                      <Image source={app.profilePic} style={Styles.appIcon} />
                    ) : (
                      <View style={Styles.emptyIcon}>
                        <Ionicons name="apps-outline" size={24} color="#666" />
                      </View>
                    )}

                    <View style={Styles.appInfo}>
                      <Text style={Styles.appName}>{app.name}</Text>
                      <View style={Styles.appDetails}>
                        <Text style={Styles.appTime}>
                          {t("growSafe.screen.TimeManagement.timeUsedText")}:{" "}
                          {app.timeUsed}
                        </Text>
                      </View>
                    </View>

                    <View style={Styles.controlIconsContainer}>
                      {controlIcons.map((icon) => (
                        <TouchableOpacity
                          key={icon.id}
                          style={Styles.iconButton}
                          onPress={(e: any) => {
                            e.stopPropagation();
                            console.log(
                              `${icon.label} icon pressed for ${app.name}`,
                            );
                          }}
                        >
                          <Ionicons
                            name={icon.name as any}
                            size={22}
                            color="#666"
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </TouchableOpacity>
                ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6C5B3",
  },
  background: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#F2A387",
  },
  backgroundLine1: {
    position: "absolute",
    top: screenHeight * -0.27,
    left: -screenWidth * 0.2,
    width: screenWidth * 1.4,
    height: screenHeight * 1,
    resizeMode: "contain",
    opacity: 10,
    zIndex: 2,
  },
  backgroundLine2: {
    position: "absolute",
    bottom: screenHeight * 0.2,
    left: screenWidth * 0.0001,
    width: screenWidth * 0.9,
    height: screenHeight * 0.6,
    resizeMode: "contain",
    opacity: 10,
    zIndex: 1,
  },
  navbarContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
  },
  backButton: {
    position: "absolute",
    top: screenHeight * 0.09,
    left: screenWidth * 0.04,
    zIndex: 10,
    padding: 10,
  },
  fixedContent: {
    paddingHorizontal: screenWidth * 0.04,
    paddingTop: screenHeight * 0.06,
    marginTop: screenHeight * 0.04,
    zIndex: 2,
  },
  scrollableContentContainer: {
    flex: 1,
    marginTop: screenHeight * 0.008,
    zIndex: 2,
  },
  whiteBackgroundTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: screenHeight * 0.015,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  scrollableContent: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  appsScrollView: {
    flex: 1,
  },
  appsScrollContent: {
    paddingHorizontal: screenWidth * 0.04,
    paddingTop: screenHeight * 0.015,
    paddingBottom: screenHeight * 0.02,
  },
  titleContainer: {
    marginBottom: screenHeight * 0.025,
    alignItems: "center",
  },
  titleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: "bold",
    color: "#000000",
    textAlign: "center",
  },
  subtitleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: "#666666",
    marginTop: 3,
    textAlign: "center",
  },
  summaryCard: {
    backgroundColor: "#F0F7FF",
    borderRadius: 16,
    padding: screenWidth * 0.04,
    marginBottom: screenHeight * 0.01,
  },
  summaryTitle: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "600",
    color: "#000000",
    marginBottom: screenHeight * 0.015,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  summaryItem: {
    alignItems: "center",
    flex: 1,
  },
  summaryNumber: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: "bold",
    color: "#EF7E56",
    marginBottom: 3,
  },
  summaryText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: "#666666",
    textAlign: "center",
  },
  summaryDivider: {
    width: 1,
    height: "80%",
    backgroundColor: "#D1E3FF",
  },
  chartContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: screenWidth * 0.035,
    marginBottom: screenHeight * 0.01,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#F0F0F0",
    alignSelf: "center",
    width: "100%",
  },
  chartHeader: {
    marginBottom: screenHeight * 0.015,
  },
  chartTitle: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "600",
    color: "#000000",
    marginBottom: 3,
  },
  chartSubtitle: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: "#666666",
  },
  chartContent: {
    alignItems: "center",
  },
  chartBarsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    width: "100%",
    height: screenHeight * 0.12,
    marginBottom: screenHeight * 0.015,
    paddingHorizontal: screenWidth * 0.01,
  },
  chartColumn: {
    flex: 1,
    alignItems: "center",
    marginHorizontal: screenWidth * 0.01,
  },
  chartBarWrapper: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center",
    width: "80%",
  },
  chartBar: {
    width: Math.max(screenWidth * 0.04, 18),
    backgroundColor: "#EF7E56",
    borderRadius: 8,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  chartDayLabel: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: "#666666",
    marginTop: 4,
  },
  chartTimeLabel: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.025, 10),
    color: "#999999",
    marginTop: 1,
  },
  chartLegend: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: screenHeight * 0.008,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: screenWidth * 0.02,
  },
  legendColor: {
    width: Math.max(screenWidth * 0.02, 12),
    height: Math.max(screenWidth * 0.02, 12),
    borderRadius: 4,
    marginRight: 6,
  },
  legendText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: "#666666",
  },
  appsList: {
    marginBottom: screenHeight * 0.02,
  },
  appCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: screenWidth * 0.035,
    marginBottom: screenHeight * 0.006,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 8,
  },
  appIcon: {
    width: Math.min(screenWidth * 0.14, 56),
    height: Math.min(screenWidth * 0.14, 56),
    borderRadius: Math.min(screenWidth * 0.14, 56) / 2,
    marginRight: screenWidth * 0.035,
    borderWidth: 2,
    borderColor: "#EF7E56",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  emptyIcon: {
    width: Math.min(screenWidth * 0.14, 56),
    height: Math.min(screenWidth * 0.14, 56),
    borderRadius: Math.min(screenWidth * 0.14, 56) / 2,
    marginRight: screenWidth * 0.035,
    borderWidth: 2,
    borderColor: "#EF7E56",
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },
  appInfo: {
    flex: 1,
  },
  appName: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "bold",
    color: "#000000",
    marginBottom: 3,
  },
  appDetails: {
    flexDirection: "row",
  },
  appTime: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: "#666666",
  },
  controlIconsContainer: {
    flexDirection: "row",
    marginLeft: screenWidth * 0.015,
  },
  iconButton: {
    padding: 5,
    marginLeft: 3,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
});