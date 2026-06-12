import axiosInstance from "@/lib/config";
import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

export default function Succes() {
  const [nbrJours, setNbrJours] = useState({});
  const [loading, setLoading] = useState(false);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const fetchChance = async () => {
      try {
        setLoading(true);
        const res = await axiosInstance.get("/chance/1");
        setNbrJours(res.data);
      } catch (err) {
        console.log(err);
      } finally {
        setLoading(false);
      }
    };

    fetchChance();
  }, []);

  return (
    <View style={Styles.container}>
      {/* Centered Logo and Text */}
      <View style={Styles.logoContainer}>
        <Image
          source={require("../../../assets/images/Succes.png")}
          style={Styles.logo}
        />

        {/* Title under logo */}
        <Text style={Styles.title}>{t("growSafe.screen.Succes.title")}</Text>

       <Text style={Styles.subtitle}>
  {t("growSafe.screen.Succes.subTitle", {
    days: nbrJours.nbrJours,
  })}
</Text>

        {/* Button centered under subtitle */}
        <TouchableOpacity style={[Styles.buttonpage]}>
          <Link href="/(growsafe)/Home" asChild>
            <Text style={Styles.buttonText}>{t("growSafe.screen.Succes.button")}</Text>
          </Link>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: screenWidth * 0.05,
  },
  logoContainer: {
    flex: 1,
    justifyContent: "flex-start", // Changed from "center" to "flex-start"
    alignItems: "center",
    paddingTop: screenHeight * 0.1, // Added top padding to position items higher
  },
  logo: {
    width: Math.min(screenWidth * 0.6, 300),
    height: Math.min(screenWidth * 0.6, 300),
    resizeMode: "contain",
  },
  title: {
    fontFamily: "Poppins", // Make sure to load Poppins font in your app
    fontWeight: "bold",
    fontSize: Math.max(screenWidth * 0.08, 24),
    color: "#000000",
    textAlign: "center",
    textTransform: "uppercase",
    marginTop: screenHeight * 0.02,
  },
  subtitle: {
    fontFamily: "Poppins", // Make sure to load Poppins font in your app
    fontSize: Math.max(screenWidth * 0.05, 14),
    color: "#FF6B6B",
    textAlign: "center",
    marginTop: screenHeight * 0.1,
    marginBottom: screenHeight * 0.05, // Added spacing before button
  },
  buttonpage: {
    backgroundColor: "#6FA3D9",
    paddingVertical: screenHeight * 0.025, // Increased padding
    paddingHorizontal: screenWidth * 0.03, // Increased padding
    borderRadius: 60,
    width: Math.min(screenWidth * 0.9, 300), // Increased width
    alignItems: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: Math.max(screenWidth * 0.04, 20), // Increased font size
    fontWeight: "bold",
  },
});
