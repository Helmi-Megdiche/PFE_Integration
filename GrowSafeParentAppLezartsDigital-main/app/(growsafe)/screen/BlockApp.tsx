import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Dimensions, Image, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import NavBar from './NavBar';
import { useTranslation } from "react-i18next";
import axiosInstance from '@/lib/config';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const SELECTED_CHILD_KEY = "selected_child_for_task";

const fallbackAppIcon = require('../../../assets/images/childManPicture.png');

export default function BlockApp() {
  const { t } = useTranslation();
  const params = useLocalSearchParams();

  const paramIdenf = useMemo(() => {
    const rawId = Array.isArray(params?.idenf) ? params.idenf[0] : params?.idenf;
    const parsed = Number(rawId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [params]);

  const [normalizedIdenf, setNormalizedIdenf] = useState<number | null>(paramIdenf);
  const [apps, setApps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);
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
            parsed?.raw?.id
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

  const buildAppIcon = (iconBase64?: string | null) => {
    if (iconBase64 && typeof iconBase64 === "string" && iconBase64.trim() !== "") {
      return { uri: `data:image/png;base64,${iconBase64}` };
    }
    return fallbackAppIcon;
  };

  const fetchApps = async () => {
    try {
      setLoading(true);
      setError("");

      if (!normalizedIdenf) {
        setApps([]);
        setError("Invalid child id");
        return;
      }

      const res = await axiosInstance.get(`/parents/apps/${normalizedIdenf}`);
      const apiApps = Array.isArray(res?.data?.items) ? res.data.items : [];

      const mappedApps = apiApps.map((item: any, index: number) => ({
        id: index + 1,
        name: item.appName || "Unknown App",
        packageName: item.packageName || "",
        profilePic: buildAppIcon(item.iconBase64),
        blocked: !!item.blocked,
      }));

      setApps(mappedApps);
    } catch (err: any) {
      const backendError =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        "Failed to fetch apps";

      console.error("Failed to fetch apps:", err?.response?.data || err?.message || err);
      setApps([]);
      setError(backendError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApps();
    const interval = setInterval(() => {
      fetchApps();
    }, 40000);

    return () => clearInterval(interval);
  }, [normalizedIdenf]);

  const totalApps = apps.length;
  const blockedApps = apps.filter(app => app.blocked).length;
  const unblockedApps = totalApps - blockedApps;

  const handleToggleBlock = async (appId: number) => {
    const app = apps.find((item) => item.id === appId);
    if (!app || !normalizedIdenf) return;

    try {
      setTogglingId(appId);

      if (app.blocked) {
        await axiosInstance.post(`/parents/unblock-app/${normalizedIdenf}`, {
          packageName: app.packageName,
        });
      } else {
        await axiosInstance.post(`/parents/block-app/${normalizedIdenf}`, {
          packageName: app.packageName,
        });
      }

      setApps(prevApps =>
        prevApps.map(item =>
          item.id === appId ? { ...item, blocked: !item.blocked } : item
        )
      );
    } catch (err: any) {
      console.error(
        "Failed to toggle block:",
        err?.response?.data || err?.message || err
      );
    } finally {
      setTogglingId(null);
    }
  };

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
        source={require('../../../assets/images/ligneOneMessenger.png')}
        style={Styles.backgroundLine1}
      />

      <Image
        source={require('../../../assets/images/ligneTwoMessenger.png')}
        style={Styles.backgroundLine2}
      />

      <View style={Styles.navbarContainer}>
        <NavBar/>
      </View>

      <TouchableOpacity style={Styles.backButton} onPress={handleBackPress}>
        <Link href="./ControllePage" >
          <Ionicons name="arrow-back" size={28} color="#000000" />
        </Link>
      </TouchableOpacity>

      <View style={Styles.fixedContent}>
        <View style={Styles.titleContainer}>
          <Text style={Styles.titleText}>{t("growSafe.screen.BlockApp.title")}</Text>
          <Text style={Styles.subtitleText}>{t("growSafe.screen.BlockApp.subtitle")}</Text>
        </View>

        <View style={Styles.summaryCard}>
          <Text style={Styles.summaryTitle}>{t("growSafe.screen.BlockApp.statisticsTitle")}</Text>
          <View style={Styles.summaryRow}>
            <View style={Styles.summaryItem}>
              <Text style={Styles.summaryNumber}>{totalApps}</Text>
              <Text style={Styles.summaryText}>{t("growSafe.screen.BlockApp.totalApps")}</Text>
            </View>
            <View style={Styles.summaryDivider} />
            <View style={Styles.summaryItem}>
              <Text style={[Styles.summaryNumber, { color: '#FF6B6B' }]}>{blockedApps}</Text>
              <Text style={Styles.summaryText}>{t("growSafe.screen.BlockApp.blocked")}</Text>
            </View>
            <View style={Styles.summaryDivider} />
            <View style={Styles.summaryItem}>
              <Text style={[Styles.summaryNumber, { color: '#4CAF50' }]}>{unblockedApps}</Text>
              <Text style={Styles.summaryText}>{t("growSafe.screen.BlockApp.unblocked")}</Text>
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
                  <Text style={{ marginTop: 10, color: "#666" }}>Loading...</Text>
                </View>
              )}

              {!loading && !!error && (
                <View style={{ alignItems: "center", paddingVertical: 20 }}>
                  <Text style={{ color: "#F44336", fontWeight: "bold", textAlign: "center" }}>
                    {error}
                  </Text>
                </View>
              )}

              {!loading && !error && apps.map((app) => (
                <TouchableOpacity
                  key={app.id}
                  style={Styles.appCard}
                  onPress={() => handleAppPress(app.id)}
                  activeOpacity={0.7}
                >
                  <Image
                    source={app.profilePic}
                    style={[
                      Styles.appIcon,
                      app.blocked ? Styles.blockedAppIcon : Styles.unblockedAppIcon
                    ]}
                  />

                  <View style={Styles.appInfo}>
                    <Text style={Styles.appName}>{app.name}</Text>
                    <View style={Styles.appDetails}>
                      <View style={[
                        Styles.blockedStatus,
                        app.blocked ? Styles.blockedStatusRed : Styles.blockedStatusGreen
                      ]}>
                        <Text style={Styles.blockedStatusText}>
                          {app.blocked
                            ? `${t("growSafe.screen.BlockApp.blockedStatus")}`
                            : `${t("growSafe.screen.BlockApp.unblockedStatus")}`}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={Styles.switchContainer}>
                    <Switch
                      value={!app.blocked}
                      onValueChange={() => handleToggleBlock(app.id)}
                      disabled={togglingId === app.id}
                      trackColor={{ false: '#FF6B6B', true: '#4CAF50' }}
                      thumbColor={app.blocked ? '#FF6B6B' : '#4CAF50'}
                      ios_backgroundColor="#3e3e3e"
                    />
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
    backgroundColor: '#F6C5B3',
  },
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#F2A387',
  },
  backgroundLine1: {
    position: 'absolute',
    top: screenHeight * -0.27,
    left: -screenWidth * 0.2,
    width: screenWidth * 1.4,
    height: screenHeight * 1,
    resizeMode: 'contain',
    opacity: 10,
    zIndex: 2,
  },
  backgroundLine2: {
    position: 'absolute',
    bottom: screenHeight * 0.2,
    left: screenWidth * 0.0001,
    width: screenWidth * 0.9,
    height: screenHeight * 0.6,
    resizeMode: 'contain',
    opacity: 10,
    zIndex: 1,
  },
  navbarContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
  },
  backButton: {
    position: 'absolute',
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
    marginTop: screenHeight * -0.01,
    zIndex: 2,
  },
  whiteBackgroundTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: screenHeight * 0.02,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  scrollableContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  appsScrollView: {
    flex: 1,
  },
  appsScrollContent: {
    paddingHorizontal: screenWidth * 0.04,
    paddingTop: screenHeight * 0.02,
    paddingBottom: screenHeight * 0.03,
  },
  titleContainer: {
    marginBottom: screenHeight * 0.03,
    alignItems: 'center',
  },
  titleText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: 'bold',
    color: '#000000',
    textAlign: 'center',
  },
  subtitleText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: '#666666',
    marginTop: 5,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: '#F0F7FF',
    borderRadius: 16,
    padding: screenWidth * 0.05,
    marginBottom: screenHeight * 0.03,
  },
  summaryTitle: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: '600',
    color: '#000000',
    marginBottom: screenHeight * 0.02,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryNumber: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: 'bold',
    color: '#EF7E56',
    marginBottom: 4,
  },
  summaryText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.03, 12),
    color: '#666666',
    textAlign: 'center',
  },
  summaryDivider: {
    width: 1,
    height: '80%',
    backgroundColor: '#D1E3FF',
  },
  appsList: {
    marginBottom: screenHeight * 0.03,
  },
  appCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 16,
    padding: screenWidth * 0.04,
    marginBottom: screenHeight * 0.012,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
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
    marginRight: screenWidth * 0.04,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  blockedAppIcon: {
    borderColor: '#FF6B6B',
    opacity: 0.7,
  },
  unblockedAppIcon: {
    borderColor: '#4CAF50',
  },
  appInfo: {
    flex: 1,
  },
  appName: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 4,
  },
  appDetails: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  blockedStatus: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  blockedStatusRed: {
    backgroundColor: '#FFE5E5',
  },
  blockedStatusGreen: {
    backgroundColor: '#E5FFE5',
  },
  blockedStatusText: {
    fontFamily: 'Poppins',
    fontSize: Math.max(screenWidth * 0.025, 10),
    fontWeight: '600',
  },
  switchContainer: {
    marginLeft: screenWidth * 0.02,
  },
});