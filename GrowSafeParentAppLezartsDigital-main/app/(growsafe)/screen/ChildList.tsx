import { useSession } from "@/context/ctx";
import axiosInstance from "@/lib/config";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
const SELECTED_CHILD_KEY = "selected_child_for_task";

export default function ChildList() {
  const { t } = useTranslation();
  const { session } = useSession();
  const router = useRouter();

  const [children, setChildren] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const controlIcons = [{ id: 5, name: "stats-chart-outline", label: "Stats" }];

  const handleStatsPress = async (child: any) => {
    try {
      const payload = {
        idenf: child.idenf,
        id: child.idenf,
        name: child.name,
        profilePicType: child.profilePicType,
        raw: child._raw ?? null,
      };
      await AsyncStorage.setItem(SELECTED_CHILD_KEY, JSON.stringify(payload));
      router.push({
        pathname: "/(growsafe)/screen/AiDashboard",
        params: {
          idenf: String(child.idenf),
          childName: child.name,
        },
      });
    } catch (error) {
      console.log("Error opening AI dashboard:", error);
    }
  };

  const handleChildPress = async (child: any) => {
    try {
      const payload = {
        idenf: child.idenf,
        id: child.idenf,
        name: child.name,
        profilePicType: child.profilePicType,
        raw: child._raw ?? null,
      };

      await AsyncStorage.setItem(SELECTED_CHILD_KEY, JSON.stringify(payload));

      console.log(`Child ${child.idenf} pressed`);

      router.push({
        pathname: "./screen/ControllePage",
        params: {
          idenf: String(child.idenf),
          childName: child.name,
        },
      });
    } catch (error) {
      console.log("Error saving selected child:", error);
    }
  };

  const handleAddChild = () => {
    console.log("Add child button pressed");
  };

  const fetchChildren = useCallback(async () => {
    const parentId = session?.parent?.idp;

    if (!parentId) {
      setChildren([]);
      return;
    }

    try {
      setLoading(true);

      const res = await axiosInstance.get(
        `/enfants/getAllChildByIdParent/${parentId}`,
      );

      const list = Array.isArray(res.data) ? res.data : [];

      const mapped = list.map((item: any) => {
        const profilePicType = item.idenf % 2 === 0 ? "female" : "male";

        return {
          id: item.idenf,
          idenf: item.idenf,
          name: `${item.nom ?? ""} ${item.prenom ?? ""}`.trim() || "Child",
          profilePicType,
          profilePic:
            profilePicType === "female"
              ? require("../../../assets/images/childWomenPicture.png")
              : require("../../../assets/images/childManPicture.png"),
          _raw: item,
        };
      });

      setChildren(mapped);
    } catch (err: any) {
      console.log(
        "Error fetching children:",
        err?.response?.data || err?.message || err,
      );
      setChildren([]);
    } finally {
      setLoading(false);
    }
  }, [session?.parent?.idp]);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  return (
    <View style={Styles.container}>
      <ScrollView
        style={Styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={Styles.titleContainer}>
          <Text style={Styles.titleText}>
            {t("growSafe.screen.ChildList.title")}
          </Text>
          <Text style={Styles.subtitleText}>
            {t("growSafe.screen.ChildList.subtitle")}
          </Text>
        </View>

        <TouchableOpacity
          style={Styles.addChildButton}
          onPress={handleAddChild}
        >
          <View style={Styles.addChildIconContainer}>
            <Ionicons name="add" size={28} color="#000" />
          </View>

          <Link href="./screen/AddChild">
            <Text style={Styles.addChildText}>
              {t("growSafe.screen.ChildList.addChildButton")}
            </Text>
          </Link>
        </TouchableOpacity>

        <View style={Styles.childrenList}>
          {loading && (
            <Text
              style={{ textAlign: "center", color: "#666", marginBottom: 10 }}
            >
              Loading...
            </Text>
          )}

          {!loading && children.length === 0 && (
            <Text
              style={{ textAlign: "center", color: "#666", marginBottom: 10 }}
            >
              {t("growSafe.screen.ChildList.NoChildrenFound")}
            </Text>
          )}

          {children.map((child) => (
            <TouchableOpacity
              key={child.idenf}
              style={Styles.childCard}
              onPress={() => handleChildPress(child)}
              activeOpacity={0.7}
            >
              <Image
                source={child.profilePic}
                style={Styles.childProfilePicture}
              />

              <View style={Styles.childInfo}>
                <Text style={Styles.childName}>{child.name}</Text>
              </View>

              <View style={Styles.controlIconsContainer}>
                {controlIcons.map((icon) => (
                  <TouchableOpacity
                    key={icon.id}
                    style={Styles.iconButton}
                    onPress={(e: any) => {
                      e.stopPropagation();
                      if (icon.id === 5) {
                        void handleStatsPress(child);
                        return;
                      }
                      console.log(
                        `${icon.label} icon pressed for ${child.name}`,
                      );
                    }}
                  >
                    <Ionicons name={icon.name as any} size={22} color="#666" />
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: screenWidth * 0.04,
    paddingTop: screenHeight * 0.06,
  },
  titleContainer: {
    marginBottom: screenHeight * 0.04,
    alignItems: "center",
  },
  titleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: "bold",
    color: "#EF7E56",
    textAlign: "center",
  },
  subtitleText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.035, 14),
    color: "#666666",
    marginTop: 5,
    textAlign: "center",
  },
  addChildButton: {
    backgroundColor: "#FCF9D8",
    borderRadius: 16,
    padding: screenWidth * 0.04,
    marginBottom: screenHeight * 0.04,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 5,
  },
  addChildIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  addChildText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "bold",
    color: "#000",
  },
  childrenList: {
    marginBottom: screenHeight * 0.2,
  },
  childCard: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: screenWidth * 0.04,
    marginBottom: screenHeight * 0.015,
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
  childProfilePicture: {
    width: Math.min(screenWidth * 0.15, 60),
    height: Math.min(screenWidth * 0.15, 60),
    borderRadius: Math.min(screenWidth * 0.15, 60) / 2,
    marginRight: screenWidth * 0.04,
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
  childInfo: {
    flex: 1,
  },
  childName: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "bold",
    color: "#000000",
    marginBottom: 4,
    textShadowColor: "rgba(0, 0, 0, 0.1)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  controlIconsContainer: {
    flexDirection: "row",
    marginLeft: screenWidth * 0.02,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  iconButton: {
    padding: 6,
    marginLeft: 4,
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
  controlPanelTitle: { marginBottom: screenHeight * 0.02 },
  controlPanelText: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.045, 18),
    fontWeight: "600",
    color: "#000000",
  },
  controlsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: screenHeight * 0.03,
  },
  controlItem: {
    width: "19%",
    alignItems: "center",
    marginBottom: screenHeight * 0.02,
  },
  controlIconContainer: {
    width: Math.min(screenWidth * 0.15, 60),
    height: Math.min(screenWidth * 0.15, 60),
    borderRadius: Math.min(screenWidth * 0.15, 60) / 2,
    backgroundColor: "#FFF5F0",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  controlLabel: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.025, 10),
    color: "#666666",
    textAlign: "center",
  },
  summaryCard: {
    backgroundColor: "#F0F7FF",
    borderRadius: 16,
    padding: screenWidth * 0.05,
    marginBottom: screenHeight * 0.05,
  },
  summaryTitle: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.04, 16),
    fontWeight: "600",
    color: "#000000",
    marginBottom: screenHeight * 0.02,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  summaryItem: { alignItems: "center", flex: 1 },
  summaryNumber: {
    fontFamily: "Poppins",
    fontSize: Math.max(screenWidth * 0.06, 24),
    fontWeight: "bold",
    color: "#EF7E56",
    marginBottom: 4,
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
});
