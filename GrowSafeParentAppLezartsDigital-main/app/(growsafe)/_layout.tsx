import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Redirect, Tabs } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Image, Platform, StyleSheet, Text, View } from "react-native";
import { useTrialGuard } from "@/hooks/useTrialGuard";

import HomeIcone from "../../assets/images/HomeIcone.png";
import ProfileIcone from "../../assets/images/ProfileIcone.png";
import SettingIcone from "../../assets/images/SettingIcone.png";

/* ================= ICONS ================= */

function CustomTabIcon({
  name,
  color,
  focused,
}: {
  name: string;
  color: string;
  focused: boolean;
}) {
  const [isPressed] = useState(false);

  return (
    <View style={styles.iconContainer}>
      <View
        style={[styles.iconSquare, (focused || isPressed) && styles.iconSquareActive]}
      >
        <FontAwesome size={28} name={name as any} color={focused ? "#FFFFFF" : color} />
      </View>
    </View>
  );
}

function CustomHomeIcon({ color, focused }: { color: string; focused: boolean }) {
  return (
    <View style={styles.iconContainer}>
      <View style={[styles.iconSquare, focused && styles.iconSquareActive]}>
        <Image
          source={HomeIcone}
          style={[styles.homeIcon, { tintColor: focused ? "#FFFFFF" : color }]}
        />
      </View>
    </View>
  );
}

function CustomProfileIcon({
  color,
  focused,
}: {
  color: string;
  focused: boolean;
}) {
  return (
    <View style={styles.iconContainer}>
      <View style={[styles.iconSquare, focused && styles.iconSquareActive]}>
        <Image
          source={ProfileIcone}
          style={[styles.homeIcon, { tintColor: focused ? "#FFFFFF" : color }]}
        />
      </View>
    </View>
  );
}

function CustomSettingIcon({
  color,
  focused,
}: {
  color: string;
  focused: boolean;
}) {
  return (
    <View style={styles.iconContainer}>
      <View style={[styles.iconSquare, focused && styles.iconSquareActive]}>
        <Image
          source={SettingIcone}
          style={[styles.homeIcon, { tintColor: focused ? "#FFFFFF" : color }]}
        />
      </View>
    </View>
  );
}

/* ================= TAB LAYOUT ================= */

export default function TabLayout() {
  const { loadingAccess, hasAccess } = useTrialGuard();

  if (loadingAccess) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#EF7E56" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  if (!hasAccess) {
    return <Redirect href="/(subscription)/SubscriptionProtected" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#080808",
        tabBarInactiveTintColor: "#000",
        tabBarStyle: {
          backgroundColor: "#ECE378",
          borderTopColor: "#ECE378",
          height: 60,
          width: 300,
          alignSelf: "center",
          marginHorizontal: 0,
          paddingTop: 10,
          paddingBottom: Platform.OS === "android" ? 20 : 10,
          borderRadius: 50,
          bottom: 40,
          elevation: 0,
        },
        tabBarLabelStyle: { display: "none" },
      }}
    >
      <Tabs.Screen
        name="Home"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <CustomHomeIcon color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="UpdateProfile"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <CustomProfileIcon color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen
        name="ParameterPage"
        options={{
          tabBarIcon: ({ color, focused }) => (
            <CustomSettingIcon color={color} focused={focused} />
          ),
        }}
      />

      <Tabs.Screen name="screen/Succes" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/Messenger" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/BlockApp" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/NavBar" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/LocationOneChild" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/TimeManagement" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/Notification" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/ChildList" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/LocalisationChild" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/ControllePage" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/SecondeNavBar" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/AddChild" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/OurOffers" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/Subscription" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/AddTask" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen name="screen/AddGift" options={{ href: null, headerShown: false, title: "" }} />
      <Tabs.Screen
        name="screen/AiDashboard"
        options={{ href: null, headerShown: false, title: "AI Safety" }}
      />
    </Tabs>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  iconSquare: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  iconSquareActive: {
    backgroundColor: "#EF7E56",
  },
  homeIcon: {
    width: 28,
    height: 28,
    resizeMode: "contain",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  loadingText: {
    marginTop: 10,
    color: "#333",
  },
});