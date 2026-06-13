import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import NavBar from "./NavBar";

const { width: screenWidth } = Dimensions.get("window");
const SELECTED_CHILD_KEY = "selected_child_for_task";

export default function ControllePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams();

  const routeChildId = useMemo(() => {
    const rawId = Array.isArray(params?.idenf)
      ? params.idenf[0]
      : params?.idenf;
    const parsed = Number(rawId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [params]);

  const routeChildName = useMemo(() => {
    return Array.isArray(params?.childName)
      ? params.childName[0]
      : params?.childName;
  }, [params]);

  const [child, setChild] = useState<any>(null);

  useEffect(() => {
    const loadSelectedChild = async () => {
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

          const storedName =
            parsed?.name ||
            `${parsed?.raw?.nom ?? ""} ${parsed?.raw?.prenom ?? ""}`.trim() ||
            "Child";

          const profilePic =
            parsed?.profilePicType === "female"
              ? require("../../../assets/images/childWomenPicture.png")
              : require("../../../assets/images/childManPicture.png");

          if (storedId) {
            setChild({
              idenf: storedId,
              id: storedId,
              name: storedName,
              profilePic,
            });
            return;
          }
        }

        if (routeChildId) {
          setChild({
            idenf: routeChildId,
            id: routeChildId,
            name: routeChildName || "Child",
            profilePic: require("../../../assets/images/childManPicture.png"),
          });
          return;
        }

        setChild(null);
      } catch (error) {
        console.log("Error loading selected child:", error);
        setChild(null);
      }
    };

    loadSelectedChild();
  }, [routeChildId, routeChildName]);

  const handleRefresh = () => {
    console.log("Refresh pressed for child:", child?.idenf);
  };

  const buildHref = (path: string) => {
    if (!child?.idenf) return path;

    return {
      pathname: path,
      params: {
        idenf: String(child.idenf),
        childName: child.name,
      },
    } as const;
  };

  const statsCards = [
    {
      id: 1,
      title: `${t("growSafe.screen.ControllePage.blockAppsCard")}`,
      startColor: "rgba(111, 163, 217, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/BlockIcon.png"),
      href: buildHref("./BlockApp"),
    },
    {
      id: 2,
      title: `${t("growSafe.screen.ControllePage.timeManagementCard")}`,
      startColor: "rgba(236, 227, 120, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/gestionIcon.png"),
      href: buildHref("./TimeManagement"),
    },
    {
      id: 3,
      title: `${t("growSafe.screen.ControllePage.locationsCard")}`,
      startColor: "rgba(146, 192, 119, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/LocationIcon.png"),
      href: buildHref("./LocationOneChild"),
    },
    {
      id: 4,
      title: `${t("growSafe.screen.ControllePage.messengerCard")}`,
      startColor: "rgba(224, 67, 129, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/messengerIcon.png"),
      href: buildHref("./Messenger"),
    },
    {
      id: 5,
      title: `${t("growSafe.screen.ControllePage.taskcard")}`,
      startColor: "rgba(74, 135, 146, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/messengerIcon.png"),
      href: buildHref("./AddTask"),
    },
    {
      id: 6,
      title: `${t("growSafe.screen.ControllePage.giftcard")}`,
      startColor: "rgba(166, 120, 236, 0.6)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/gestionIcon.png"),
      href: buildHref("./AddGift"),
    },
    {
      id: 7,
      title: t("aiDashboard.title"),
      startColor: "rgba(239, 126, 86, 0.55)",
      endColor: "rgba(255, 255, 255, 0.9)",
      icon: require("../../../assets/images/gestionIcon.png"),
      href: null,
      onPress: () => {
        if (!child?.idenf) return;
        router.push({
          pathname: "/(growsafe)/screen/AiDashboard",
          params: {
            idenf: String(child.idenf),
            childName: child.name,
          },
        });
      },
    },
  ];

  return (
    <View style={styles.container}>
      <NavBar />

      <Image
        source={require("../../../assets/images/ligneOneMessenger.png")}
        style={styles.topLeftImage}
      />

      <Image
        source={require("../../../assets/images/ligneTwoMessenger.png")}
        style={styles.topRightImage}
      />

      <View style={styles.childCard}>
        <Image
          source={
            child?.profilePic ||
            require("../../../assets/images/childManPicture.png")
          }
          style={styles.childImage}
        />
        <Text style={styles.childName}>{child?.name || "Child"}</Text>
        <Text style={styles.controlText}>
          {t("growSafe.screen.ControllePage.title")}
        </Text>
      </View>

      <View style={styles.whiteCard}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.whiteCardScrollContent}
        >
          {statsCards.map((stat) => {
            const cardBody = (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={stat.onPress ?? handleRefresh}
                style={styles.statCardTouchable}
              >
                <LinearGradient
                  colors={[stat.startColor, stat.endColor]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.statCardBackground}
                />

                <View style={styles.statCardContent}>
                  <Image
                    source={require("../../../assets/images/UnderIcon.png")}
                    style={styles.iconCircle}
                  />
                  <Image source={stat.icon} style={styles.statIcon} />
                  <Text style={styles.statTitle}>{stat.title}</Text>
                </View>
              </TouchableOpacity>
            );

            if (stat.href) {
              return (
                <Link key={stat.id} href={stat.href as any} asChild>
                  {cardBody}
                </Link>
              );
            }

            return <View key={stat.id}>{cardBody}</View>;
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3B39C",
  },
  topLeftImage: {
    position: "absolute",
    top: -200,
    left: screenWidth * 0.05,
    width: 500,
    height: 500,
    resizeMode: "contain",
    zIndex: 0,
  },
  topRightImage: {
    position: "absolute",
    top: -20,
    right: screenWidth * 0.3,
    width: 500,
    height: 500,
    resizeMode: "contain",
    opacity: 0.6,
    zIndex: 0,
  },
  childCard: {
    margin: 0,
    marginTop: -5,
    borderRadius: 20,
    padding: 20,
    alignItems: "center",
  },
  childImage: {
    width: 60,
    height: 60,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#EF7E56",
    marginBottom: 10,
  },
  childName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#000",
  },
  controlText: {
    fontSize: 16,
    color: "#666",
  },
  whiteCard: {
    backgroundColor: "#FFFFFF",
    marginBottom: 60,
    borderRadius: 22,
    padding: 18,
    elevation: 5,
    width: "100%",
    height: 800,
  },
  whiteCardScrollContent: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingBottom: 20,
  },
  statCardTouchable: {
    width: "45%",
    height: 160,
    marginBottom: 0,
    borderRadius: 18,
    overflow: "hidden",
    elevation: 0,
    marginTop: 12,
  },
  statCardBackground: {
    position: "absolute",
    width: "100%",
    height: "100%",
    borderRadius: 18,
  },
  statCardContent: {
    flex: 1,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    padding: 5,
  },
  iconCircle: {
    position: "absolute",
    width: 180,
    height: 180,
    resizeMode: "contain",
    top: -35,
    left: -22,
  },
  statIcon: {
    width: 30,
    height: 30,
    resizeMode: "contain",
    marginBottom: 15,
    zIndex: 4,
    top: -30,
    left: -38,
  },
  statTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#000",
    textAlign: "center",
  },
});
