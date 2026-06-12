import { useSession } from "@/context/ctx";
import { primeAccessCache, resetAccessCache } from "@/hooks/useTrialGuard";
import axiosInstance from "@/lib/config";
import { login } from "@/service/auth";
import { Link, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

// Responsive scaling factors based on screen size
const scaleWidth = screenWidth / 375; // Base width: iPhone 12/13/14 (375)
const scaleHeight = screenHeight / 812; // Base height: iPhone 12/13/14 (812)
const scale = Math.min(scaleWidth, scaleHeight);

// Function to scale size responsively
const responsiveSize = (size: number) => Math.round(size * scale);

// Custom Alert Component
interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: "success" | "error" | "info";
  onClose: () => void;
  buttons?: Array<{
    text: string;
    onPress: () => void;
    style?: "primary" | "secondary" | "cancel";
  }>;
}

const CustomAlert: React.FC<CustomAlertProps> = ({
  visible,
  title,
  message,
  type = "info",
  onClose,
  buttons = [{ text: "ok", onPress: onClose, style: "primary" }],
}) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
          easing: Easing.out(Easing.ease),
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1.5)),
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.9,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  const getAlertStyle = () => {
    switch (type) {
      case "success":
        return styles.alertSuccess;
      case "error":
        return styles.alertError;
      case "info":
      default:
        return styles.alertInfo;
    }
  };

  const getButtonStyle = (buttonStyle?: string) => {
    switch (buttonStyle) {
      case "secondary":
        return styles.buttonSecondary;
      case "cancel":
        return styles.buttonCancel;
      case "primary":
      default:
        return type === "error"
          ? styles.buttonError
          : type === "success"
            ? styles.buttonSuccess
            : styles.buttonPrimary;
    }
  };

  const getButtonTextStyle = (buttonStyle?: string) => {
    switch (buttonStyle) {
      case "secondary":
        return styles.buttonSecondaryText;
      case "cancel":
        return styles.buttonCancelText;
      default:
        return styles.buttonPrimaryText;
    }
  };

  return (
    <Modal
      transparent={true}
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.alertOverlay}>
        <Animated.View
          style={[
            styles.alertContainer,
            getAlertStyle(),
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={styles.alertHeader}>
            <Text style={styles.alertTitle}>{title}</Text>
            {type === "success" && (
              <View style={styles.successIcon}>
                <Text style={styles.successIconText}>✓</Text>
              </View>
            )}
            {type === "error" && (
              <View style={styles.errorIcon}>
                <Text style={styles.errorIconText}>!</Text>
              </View>
            )}
          </View>

          <Text style={styles.alertMessage}>{message}</Text>

          <View style={styles.alertButtons}>
            {buttons.map((button, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.alertButton,
                  getButtonStyle(button.style),
                  buttons.length > 1 && styles.multipleButtons,
                ]}
                onPress={() => {
                  button.onPress();
                  if (button.style !== "cancel") {
                    onClose();
                  }
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.alertButtonText,
                    getButtonTextStyle(button.style),
                  ]}
                >
                  {button.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

export default function Signin() {
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { t, i18n } = useTranslation();

  // Custom alert state
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info",
  );
  const [alertButtons, setAlertButtons] = useState<
    Array<{
      text: string;
      onPress: () => void;
      style?: "primary" | "secondary" | "cancel";
    }>
  >([{ text: "OK", onPress: () => {}, style: "primary" }]);

  const showAlert = (
    title: string,
    message: string,
    type: "success" | "error" | "info" = "info",
    buttons?: Array<{
      text: string;
      onPress: () => void;
      style?: "primary" | "secondary" | "cancel";
    }>,
  ) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    if (buttons) {
      setAlertButtons(buttons);
    } else {
      setAlertButtons([{ text: "OK", onPress: () => {}, style: "primary" }]);
    }
    setAlertVisible(true);
  };

  const handleLogin = async () => {
    // Basic validation
    if (!email.trim() || !password.trim()) {
      showAlert(
        `${t("auth.signin.errorTitle")} `,
        `${t("auth.signin.subTitleAlertOne")} `,
        "error",
      );
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      showAlert("Erreur", `${t("auth.signin.subtitleAlertTwo")} `, "error");
      return;
    }

    setLoading(true);

    try {
      const loginData = {
        email: email.trim(),
        motpasse: password.trim(),
      };

      const response = await login(loginData);

      resetAccessCache();

      const parentId = response?.parent?.idp || response?.parent?.id;

      const sessionData = {
        parent: response.parent,
        token: response.token,
        timestamp: new Date().toISOString(),
      };

      if (!parentId) {
        await signIn(sessionData);
        router.replace("/(subscription)/SubscriptionProtected");
        return;
      }

      let accessData: any = null;

      try {
        const accessRes = await axiosInstance.get(
          `/parents/${parentId}/access-status`,
          {
            headers: {
              Authorization: `Bearer ${response.token}`,
            },
          },
        );

        accessData = accessRes.data;

        console.log("ACCESS STATUS AFTER LOGIN:", accessData);

        // Fill cache before entering guarded pages
        primeAccessCache(parentId, accessData);
      } catch (accessError: any) {
        console.log(
          "Access check after login error:",
          accessError?.response?.data || accessError?.message,
        );

        accessData = {
          hasAccess: false,
          reason: "SERVER_ERROR",
          message: "Erreur lors de la vérification d'accès",
        };

        primeAccessCache(parentId, accessData);
      }

      // IMPORTANT: wait until session is saved
      await signIn(sessionData);

      router.replace("/(growsafe)/Home");
    } catch (error: any) {
      console.error("Login error:", error);
      let errorMessage = `${t("auth.signin.errorMessage")} `;

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }

      showAlert("Erreur", errorMessage, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    // You can add forgot password navigation here
    router.replace("/(auth)/forgotPassword");
  };

  return (
    <View style={styles.container}>
      {/* Custom Alert */}
      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        buttons={alertButtons}
      />

      {/* Left Line Image - Under baby, top left */}
      <View style={styles.FirstLigneContainer}>
        <Image
          source={require("../../assets/images/ligneLeftSignin.png")}
          style={styles.FirstLigne}
        />
      </View>

      {/* Right Line Image - Under baby, top right */}
      <View style={styles.SecondeLigneContainer}>
        <Image
          source={require("../../assets/images/scondeLigneSingin.png")}
          style={styles.SecondeLigne}
        />
      </View>

      {/* Baby Image */}
      <View style={styles.BabyContainer}>
        <Image
          source={require("../../assets/images/SecondeBaby.png")}
          style={styles.BabyImage}
        />
      </View>

      {/* White Card */}
      <View style={styles.whiteCard}>
        {/* Email Input */}
        <TextInput
          style={styles.emailInput}
          placeholder={t("auth.signin.emailPlaceholder")}
          placeholderTextColor="#21293B"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          editable={!loading}
        />

        {/* Password Input */}
        <TextInput
          style={styles.passwordInput}
          placeholder={t("auth.signin.passwordPlaceholder")}
          placeholderTextColor="#21293B"
          secureTextEntry={true}
          value={password}
          onChangeText={setPassword}
          editable={!loading}
        />

        {/* SE CONNECTER Button */}
        <TouchableOpacity
          style={[styles.connectButton, loading && styles.disabledButton]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <Text style={styles.connectButtonText}>
              {t("auth.signin.loadingButton")}
            </Text>
          ) : (
            <Text style={styles.connectButtonText}>
              {" "}
              {t("auth.signin.loginButton")}{" "}
            </Text>
          )}
        </TouchableOpacity>

        {/* Mot de passe oublié */}
        <TouchableOpacity
          style={styles.forgotPasswordContainer}
          onPress={handleForgotPassword}
          disabled={loading}
        >
          <Text style={styles.forgotPasswordText}>
            {t("auth.signin.forgotPassword")}
          </Text>
          <View style={styles.underline} />
        </TouchableOpacity>

        {/* CRÉER UN COMPTE Button */}
        <TouchableOpacity
          style={[styles.createAccountButton, loading && styles.disabledButton]}
          disabled={loading}
        >
          <Link href="/(auth)/signup" asChild>
            <Text style={styles.createAccountButtonText}>
              {t("auth.signin.createAccount")}
            </Text>
          </Link>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Existing styles (unchanged)
  container: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
    backgroundColor: "#ECE378",
  },

  // Left Line Container
  FirstLigneContainer: {
    position: "absolute",
    top: responsiveSize(-50),
    left: responsiveSize(80),
    zIndex: 0,
  },

  FirstLigne: {
    width: responsiveSize(400),
    height: responsiveSize(300),
    resizeMode: "contain",
  },

  // Right Line Container
  SecondeLigneContainer: {
    position: "absolute",
    top: responsiveSize(60),
    right: responsiveSize(80),
    zIndex: 0,
  },

  SecondeLigne: {
    width: responsiveSize(400),
    height: responsiveSize(400),
    resizeMode: "contain",
    transform: [{ scaleX: -1 }],
  },

  BabyContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: responsiveSize(300),
    zIndex: 2,
  },

  BabyImage: {
    width: Math.min(responsiveSize(318.75), 390),
    height: Math.min(responsiveSize(487.2), 400),
    resizeMode: "contain",
    marginTop: responsiveSize(250),
  },

  // White Card
  whiteCard: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: responsiveSize(30),
    borderTopRightRadius: responsiveSize(30),
    paddingTop: responsiveSize(40),
    paddingHorizontal: responsiveSize(20),
    paddingBottom: responsiveSize(40),
    alignItems: "center",
    zIndex: 1,
  },

  // Email Input
  emailInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(20),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  // Password Input
  passwordInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(30),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  // SE CONNECTER Button
  connectButton: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#ECE378",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: responsiveSize(20),
  },

  connectButtonText: {
    color: "#E04381",
    fontSize: responsiveSize(16),
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  // Disabled button style
  disabledButton: {
    opacity: 0.6,
  },

  // Forgot Password
  forgotPasswordContainer: {
    marginBottom: responsiveSize(30),
    alignItems: "center",
  },

  forgotPasswordText: {
    color: "#6FA3D9",
    fontSize: responsiveSize(14),
    marginBottom: responsiveSize(5),
  },

  underline: {
    width: responsiveSize(20),
    height: 1,
    backgroundColor: "#6FA3D9",
  },

  // CRÉER UN COMPTE Button
  createAccountButton: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "transparent",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#E04381",
  },

  createAccountButtonText: {
    color: "#E04381",
    fontSize: responsiveSize(16),
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  // Custom Alert Styles
  alertOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(20),
  },

  alertContainer: {
    width: "100%",
    maxWidth: responsiveSize(320),
    backgroundColor: "#FFFFFF",
    borderRadius: responsiveSize(20),
    padding: responsiveSize(25),
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },

  alertSuccess: {
    borderTopWidth: responsiveSize(4),
    borderTopColor: "#4CAF50",
  },

  alertError: {
    borderTopWidth: responsiveSize(4),
    borderTopColor: "#F44336",
  },

  alertInfo: {
    borderTopWidth: responsiveSize(4),
    borderTopColor: "#2196F3",
  },

  alertHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: responsiveSize(15),
  },

  alertTitle: {
    fontSize: responsiveSize(20),
    fontWeight: "bold",
    color: "#21293B",
    flex: 1,
  },

  successIcon: {
    width: responsiveSize(30),
    height: responsiveSize(30),
    borderRadius: responsiveSize(15),
    backgroundColor: "#4CAF50",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: responsiveSize(10),
  },

  successIconText: {
    color: "#FFFFFF",
    fontSize: responsiveSize(18),
    fontWeight: "bold",
  },

  errorIcon: {
    width: responsiveSize(30),
    height: responsiveSize(30),
    borderRadius: responsiveSize(15),
    backgroundColor: "#F44336",
    justifyContent: "center",
    alignItems: "center",
    marginLeft: responsiveSize(10),
  },

  errorIconText: {
    color: "#FFFFFF",
    fontSize: responsiveSize(18),
    fontWeight: "bold",
  },

  alertMessage: {
    fontSize: responsiveSize(16),
    color: "#666666",
    lineHeight: responsiveSize(22),
    marginBottom: responsiveSize(25),
  },

  alertButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },

  alertButton: {
    paddingVertical: responsiveSize(12),
    paddingHorizontal: responsiveSize(24),
    borderRadius: responsiveSize(25),
    minWidth: responsiveSize(80),
    alignItems: "center",
  },

  multipleButtons: {
    marginLeft: responsiveSize(10),
  },

  buttonPrimary: {
    backgroundColor: "#E04381",
  },

  buttonSuccess: {
    backgroundColor: "#4CAF50",
  },

  buttonError: {
    backgroundColor: "#F44336",
  },

  buttonSecondary: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#E04381",
  },

  buttonCancel: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#999999",
  },

  alertButtonText: {
    fontSize: responsiveSize(14),
    fontWeight: "600",
    textTransform: "uppercase",
  },

  buttonPrimaryText: {
    color: "#FFFFFF",
  },

  buttonSecondaryText: {
    color: "#E04381",
  },

  buttonCancelText: {
    color: "#666666",
  },
});
