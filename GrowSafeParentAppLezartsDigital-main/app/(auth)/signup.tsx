import { useSession } from "@/context/ctx"; // ADDED: Import useSession
import { signup } from "@/service/auth";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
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
  buttons = [{ text: "OK", onPress: onClose, style: "primary" }],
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

export default function SignupPage() {
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [motpasse, setMotpasse] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { signIn } = useSession(); // ADDED: Get signIn from useSession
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

  // Function to handle image selection
  const pickImage = async () => {
    try {
      // Request permissions
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert(
          `${t("auth.signup.permissionTitle")}`,
          `${t("auth.signup.permissionMessage")}`,
          "error",
        );
        return;
      }

      // FIXED: Use the new format to avoid deprecation warning
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], // Use array format
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true, // Important: Get base64 for backend
      });

      if (!result.canceled && result.assets[0].base64) {
        // Create base64 string with proper format
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setImage(base64Image);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      showAlert("Error", `${t("auth.signup.errorMessage")}`, "error");
    }
  };

  // Function to handle signup
  const handleSignup = async () => {
    // Validate inputs
    if (!nom || !prenom || !phoneNumber || !email || !motpasse) {
      showAlert("Error", `${t("auth.signup.fillFieldsError")}`, "error");
      return;
    }

    if (!email.includes("@") || !email.includes(".")) {
      showAlert("Error", `${t("auth.signup.validEmailError")}`, "error");
      return;
    }

    if (motpasse.length < 6) {
      showAlert("Error", `${t("auth.signup.passwordLengthError")}`, "error");
      return;
    }

    setLoading(true);

    try {
      // Prepare signup data
      const signupData = {
        nom,
        prenom,
        phoneNumber,
        email,
        motpasse,
        image: image || undefined, // Send image if exists
      };

      // Call signup API
      const response = await signup(signupData);

      // FIXED: Store session after signup
      if (response.parent && response.token) {
        const sessionData = {
          parent: response.parent,
          token: response.token,
          timestamp: new Date().toISOString(),
        };
        signIn(sessionData);
        router.replace("/(growsafe)/screen/Succes");
      }
    } catch (error: any) {
      console.error("Signup error:", error);

      // Handle specific errors
      if (error.response?.data?.error) {
        showAlert("Error", error.response.data.error, "error");
      } else if (error.response?.data?.message) {
        showAlert("Error", error.response.data.message, "error");
      } else {
        showAlert("Error", `${t("auth.signup.signupError")}`, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={Styles.container}>
      {/* Custom Alert */}
      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        buttons={alertButtons}
      />

      {/* Baby Image */}
      <View style={Styles.BabyContainer}>
        <Image
          source={require("../../assets/images/SecondeBaby.png")}
          style={Styles.BabyImage}
        />
      </View>

      {/* White Card */}
      <View style={Styles.whiteCard}>
        {/* Title: CRÉER UN COMPTE */}
        <Text style={Styles.title}>{t("auth.signup.title")}</Text>

        {/* Subtitle: INSCRIVEZ VOUS POUR COMMENCER */}
        <Text style={Styles.subtitle}>{t("auth.signup.subtitle")}</Text>

        {/* Profile Picture with Upload Option */}
        <TouchableOpacity
          onPress={pickImage}
          style={Styles.ProfilePictureContainer}
        >
          {image ? (
            <Image
              source={{ uri: image }}
              style={Styles.ProfilePictureSelected}
            />
          ) : (
            <Image
              source={require("../../assets/images/ProfilePicture.png")}
              style={Styles.ProfilePicture}
            />
          )}
          <Text style={Styles.profilePictureText}>
            {image
              ? `${t("auth.signup.changePhotoText")}`
              : `${t("auth.signup.profilePictureText")}`}
          </Text>
        </TouchableOpacity>

        {/* Nom Input */}
        <TextInput
          style={Styles.nomInput}
          placeholder={t("auth.signup.nomPlaceholder")}
          placeholderTextColor="#21293B"
          value={nom}
          onChangeText={setNom}
        />

        {/* Prénom Input */}
        <TextInput
          style={Styles.prenomInput}
          placeholder={t("auth.signup.prenomPlaceholder")}
          placeholderTextColor="#21293B"
          value={prenom}
          onChangeText={setPrenom}
        />

        {/* Numéro de téléphone Input */}
        <TextInput
          style={Styles.phoneInput}
          placeholder={t("auth.signup.phonePlaceholder")}
          placeholderTextColor="#21293B"
          keyboardType="phone-pad"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
        />

        {/* Email Input */}
        <TextInput
          style={Styles.emailInput}
          placeholder={t("auth.signup.emailPlaceholder")}
          placeholderTextColor="#21293B"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        {/* Password Input */}
        <TextInput
          style={Styles.passwordInput}
          placeholder={t("auth.signup.passwordPlaceholder")}
          placeholderTextColor="#21293B"
          secureTextEntry={true}
          value={motpasse}
          onChangeText={setMotpasse}
        />

        {/* S'INSCRIRE Button */}
        <TouchableOpacity
          style={[
            Styles.inscrireButton,
            loading && Styles.inscrireButtonDisabled,
          ]}
          onPress={handleSignup}
          disabled={loading}
        >
          <Text style={Styles.inscrireButtonText}>
            {loading
              ? `${t("auth.signup.loadingButton")}`
              : `${t("auth.signup.signupButton")}`}
          </Text>
        </TouchableOpacity>

        {/* Already have account link */}
        <TouchableOpacity
          style={Styles.loginLinkContainer}
          onPress={() => router.push("/(auth)/signin")}
        >
          <Text style={Styles.loginLinkText}>
            {t("auth.signup.loginLink")}
            <Text style={Styles.loginLinkBold}>
              {t("auth.signup.loginLinkBold")}
            </Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-start",
    alignItems: "center",
    backgroundColor: "#ECE378",
  },

  BabyContainer: {
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: responsiveSize(300),
  },

  BabyImage: {
    width: Math.min(responsiveSize(318.75), 150),
    height: Math.min(responsiveSize(487.2), 150),
    resizeMode: "contain",
    marginTop: responsiveSize(-120),
    zIndex: 5,
  },

  // White Card
  whiteCard: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: responsiveSize(30),
    borderTopRightRadius: responsiveSize(30),
    paddingTop: responsiveSize(10),
    paddingHorizontal: responsiveSize(20),
    paddingBottom: responsiveSize(40),
    alignItems: "center",
  },

  // Title
  title: {
    color: "#EF7E56",
    fontSize: responsiveSize(24),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: responsiveSize(8),
    textTransform: "uppercase",
  },

  // Subtitle
  subtitle: {
    color: "#000000",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
    textAlign: "center",
    marginBottom: responsiveSize(20),
    textTransform: "uppercase",
  },

  // Profile Picture Container
  ProfilePictureContainer: {
    marginBottom: responsiveSize(20),
    alignItems: "center",
  },

  // Profile Picture Placeholder
  ProfilePicture: {
    width: responsiveSize(80),
    height: responsiveSize(80),
    resizeMode: "contain",
    borderRadius: responsiveSize(60),
    borderWidth: 2,
    borderColor: "#E0E0E0",
  },

  // Selected Profile Picture
  ProfilePictureSelected: {
    width: responsiveSize(80),
    height: responsiveSize(80),
    resizeMode: "cover",
    borderRadius: responsiveSize(60),
    borderWidth: 2,
    borderColor: "#E04381",
  },

  profilePictureText: {
    marginTop: responsiveSize(8),
    color: "#E04381",
    fontSize: responsiveSize(12),
    fontFamily: "Poppins",
  },

  // Nom Input
  nomInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(15),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  // Prénom Input
  prenomInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(15),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  // Phone Input
  phoneInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(15),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  // Email Input
  emailInput: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(15),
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

  // S'inscrire Button
  inscrireButton: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#E04381",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: responsiveSize(15),
  },

  inscrireButtonDisabled: {
    backgroundColor: "#CCCCCC",
  },

  inscrireButtonText: {
    color: "#FFFFFF",
    fontSize: responsiveSize(16),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  // Login Link
  loginLinkContainer: {
    marginTop: responsiveSize(10),
  },

  loginLinkText: {
    color: "#21293B",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
  },

  loginLinkBold: {
    fontWeight: "bold",
    color: "#E04381",
  },
});

const styles = StyleSheet.create({
  // Custom Alert Styles (same as signin page)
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
