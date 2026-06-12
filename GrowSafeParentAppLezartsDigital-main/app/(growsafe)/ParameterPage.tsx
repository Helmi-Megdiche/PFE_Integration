import { useSession } from "@/context/ctx";
import { baseURL } from "@/lib/config";
import { deleteParent, logout } from "@/service/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const scaleWidth = screenWidth / 375;
const scaleHeight = screenHeight / 812;
const scale = Math.min(scaleWidth, scaleHeight);

const responsiveSize = (size: number) => Math.round(size * scale);

// Custom Alert Component
interface CustomAlertProps {
  visible: boolean;
  title: string;
  message: string;
  type?: "success" | "error" | "confirm" | "warning";
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
  isLoading?: boolean;
}

const CustomAlert = ({
  visible,
  title,
  message,
  type = "success",
  onConfirm,
  onCancel,
  confirmText = "OK",
  cancelText = "Annuler",
  isLoading = false,
}: CustomAlertProps) => {
  const getTitleColor = () => {
    switch (type) {
      case "error":
        return "#F44336";
      case "warning":
        return "#EF7E56";
      case "confirm":
        return "#EF7E56";
      default:
        return "#EF7E56";
    }
  };

  const getConfirmButtonColor = () => {
    switch (type) {
      case "error":
        return "#F44336";
      case "warning":
        return "#EF7E56";
      default:
        return "#E04381";
    }
  };

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={Styles.alertOverlay}>
        <View style={Styles.alertBox}>
          <Text
            style={[Styles.alertTitle, { color: getTitleColor() }]}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {title}
          </Text>
          <Text style={Styles.alertMessage}>{message}</Text>

          <View style={Styles.alertButtonContainer}>
            {(type === "confirm" || type === "warning") && (
              <TouchableOpacity
                style={[Styles.alertButton, Styles.alertCancelButton]}
                onPress={onCancel}
                disabled={isLoading}
              >
                <Text
                  style={Styles.alertCancelButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {cancelText}
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                Styles.alertButton,
                Styles.alertConfirmButton,
                { backgroundColor: getConfirmButtonColor() },
              ]}
              onPress={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text
                  style={Styles.alertButtonText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {confirmText}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function ParameterPage() {
  const [isDeleting, setIsDeleting] = useState(false);
  const { signOut, session, isLoading, refreshSession } = useSession();
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [profileImageUri, setProfileImageUri] = useState(null);
  const { t, i18n } = useTranslation();
  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState("ar-AR");

  // Alert states
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error" | "confirm" | "warning",
    onConfirm: () => {},
    onCancel: () => {},
    confirmText: "OK",
    cancelText: "Annuler",
    isLoading: false,
  });

  const mapParentToUserData = (parentData: any) => {
    const mappedData = {
      idp: parentData.idp,
      nom: parentData.nom || "Non spécifié",
      prenom: parentData.prenom || "Non spécifié",
      phoneNumber:
        parentData.phoneNumber || parentData.phone || "+216 00 000 000",
      email: parentData.email || "Non spécifié",
      image: parentData.image || null,
    };

    setUserData(mappedData);

    if (parentData.image && typeof parentData.image === "string") {
      if (parentData.image.startsWith("data:image")) {
        setProfileImageUri({ uri: parentData.image });
      } else if (parentData.image.includes("http")) {
        setProfileImageUri({ uri: parentData.image });
      } else {
        setProfileImageUri({
          uri: `${baseURL}uploads/${parentData.image}`,
        });
      }
    } else {
      setProfileImageUri(null);
    }
  };

  useEffect(() => {
    const loadUserData = async () => {
      if (session?.parent?.idp) {
        mapParentToUserData(session.parent);
        return;
      }

      if (!isLoading && session?.token) {
        try {
          const refreshed = await refreshSession();
          if (refreshed?.parent?.idp) {
            mapParentToUserData(refreshed.parent);
          }
        } catch (error) {
          console.error("Failed to refresh session for settings:", error);
        }
      }
    };

    loadUserData();

    AsyncStorage.getItem("language").then((savedLanguage) => {
      if (savedLanguage) {
        setCurrentLanguage(savedLanguage);
      } else {
        setCurrentLanguage(i18n.language);
      }
    });
  }, [session, isLoading, refreshSession, i18n.language]);

  // Function to change language
  const changeLanguage = async (langCode: string) => {
    try {
      await AsyncStorage.setItem("language", langCode);
      await i18n.changeLanguage(langCode);
      setCurrentLanguage(langCode);
      setLanguageModalVisible(false);

      // Show success message
      showAlert(
        "Succès",
        `${t("growSafe.tabsPage.ParameterPage.languageChanged")}`,
        "success",
      );
    } catch (error) {
      console.error("Error changing language:", error);
      showAlert(
        "Erreur",
        `${t("growSafe.tabsPage.ParameterPage.languageChangeError")}`,
        "error",
      );
    }
  };

  // Get language display name
  const getLanguageName = (code: string) => {
    switch (code) {
      case "en-US":
        return "English";
      case "fr-FR":
        return "Français";
      case "ar-AR":
        return "العربية";
      default:
        return code;
    }
  };

  // Get current language display name
  const getCurrentLanguageName = () => {
    return getLanguageName(currentLanguage);
  };

  // Language options
  const languages = [
    { code: "en-US", name: "English" },
    { code: "fr-FR", name: "Français" },
    { code: "ar-AR", name: "العربية" },
  ];

  // Show alert function
  const showAlert = (
    title: string,
    message: string,
    type: "success" | "error" | "confirm" | "warning" = "success",
    onConfirm?: () => void,
    onCancel?: () => void,
    confirmText?: string,
    cancelText?: string,
    isLoading?: boolean,
  ) => {
    setAlertConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setAlertVisible(false)),
      onCancel: onCancel || (() => setAlertVisible(false)),
      confirmText: confirmText || "OK",
      cancelText: cancelText || "Annuler",
      isLoading: isLoading || false,
    });
    setAlertVisible(true);
  };

  // Get parent ID from session
  const parentId = session?.parent?.idp;

  const handleDeleteAccount = async () => {
    if (!parentId) {
      showAlert(
        "Erreur",
        `${t("growSafe.tabsPage.ParameterPage.errorMessage")}`,
        "error",
      );
      return;
    }

    try {
      setIsDeleting(true);
      showAlert(
        `${t("growSafe.tabsPage.ParameterPage.deleteAccountTitle")}`,
        "Votre compte est en cours de suppression...",
        "warning",
        undefined,
        undefined,
        "",
        "",
        true,
      );

      // Call the delete API
      await deleteParent(parentId);

      setAlertVisible(false);

      // Show success message
      showAlert(
        "Compte supprimé",
        `${t("growSafe.tabsPage.ParameterPage.deleteAccountSuccess")}`,
        "success",
        async () => {
          // Perform logout after successful deletion
          try {
            await logout();
            signOut();
            router.replace("/");
          } catch (error) {
            console.error("Logout error after deletion:", error);
          }
        },
      );
    } catch (error: any) {
      console.error("Error deleting account:", error);

      let errorMessage = `${t("growSafe.tabsPage.ParameterPage.deleteAccountError")}`;

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }

      showAlert("Erreur", errorMessage, "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const showDeleteConfirmation = () => {
    showAlert(
      "SUPPRESSION DE COMPTE",
      `${t("growSafe.tabsPage.ParameterPage.deleteAccountConfirm")}`,
      "confirm",
      handleDeleteAccount,
      () => setAlertVisible(false),
      `${t("growSafe.tabsPage.ParameterPage.confirmDelete")}`,
      `${t("growSafe.tabsPage.ParameterPage.cancel")}`,
    );
  };

  const handleLogout = async () => {
    showAlert(
      `${t("growSafe.tabsPage.ParameterPage.logoutConfirmTitle")}`,
      `${t("growSafe.tabsPage.ParameterPage.logoutConfirmMessage")}`,
      "confirm",
      async () => {
        try {
          await logout();
          signOut();
          router.replace("/");

          // Show success message after redirection
          showAlert(
            "Succès",
            `${t("growSafe.tabsPage.ParameterPage.logoutSuccess")}`,
            "success",
          );
        } catch (error) {
          console.error("Logout error:", error);
          showAlert(
            "Erreur",
            `${t("growSafe.tabsPage.ParameterPage.logoutError")}`,
            "error",
          );
        }
      },
      () => setAlertVisible(false),
      `${t("growSafe.tabsPage.ParameterPage.logoutConfirm")}`,
      `${t("growSafe.tabsPage.ParameterPage.logoutCancel")}`,
    );
  };

  if (isLoading || (!userData && session?.token)) {
    return (
      <View
        style={[
          Styles.container,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color="#EF7E56" />
        <Text style={{ marginTop: 12 }}>
          {t("growSafe.tabsPage.ParameterPage.loadingText")}
        </Text>
      </View>
    );
  }

  if (!userData) {
    return (
      <View
        style={[
          Styles.container,
          { justifyContent: "center", alignItems: "center", padding: 24 },
        ]}
      >
        <Text style={{ textAlign: "center", marginBottom: 16 }}>
          {t("growSafe.tabsPage.ParameterPage.loadingText")}
        </Text>
        <TouchableOpacity
          style={Styles.logoutButton}
          onPress={() => router.replace("/(auth)/signin")}
        >
          <Text style={Styles.logoutButtonText}>
            {t("growSafe.tabsPage.ParameterPage.logoutButton")}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={Styles.container}>
      {/* Baby Image */}
      <View style={Styles.BabyContainer}>
        <Image
          source={require("../../assets/images/SecondeBaby.png")}
          style={Styles.BabyImage}
        />
      </View>

      {/* White Card */}
      <View style={Styles.whiteCard}>
        <ScrollView
          style={Styles.scrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={Styles.scrollContent}
        >
          <Text style={Styles.title}>
            {t("growSafe.tabsPage.ParameterPage.title")}
          </Text>
          <Text style={Styles.subtitle}>
            {t("growSafe.tabsPage.ParameterPage.subtitle")}
          </Text>

          <View style={Styles.ProfilePictureContainer}>
            {profileImageUri ? (
              <Image source={profileImageUri} style={Styles.ProfilePicture} />
            ) : (
              <Image
                source={require("../../assets/images/ProfilePicture.png")}
                style={Styles.ProfilePicture}
              />
            )}
          </View>

          {/* Display user information from backend */}
          <View style={Styles.infoContainer}>
            <Text style={Styles.infoLabel}>
              {t("growSafe.tabsPage.ParameterPage.nameLabel")}
            </Text>
            <View style={Styles.infoValueContainer}>
              <Text style={Styles.infoValue}>{userData.nom}</Text>
            </View>
          </View>

          <View style={Styles.infoContainer}>
            <Text style={Styles.infoLabel}>
              {t("growSafe.tabsPage.ParameterPage.firstNameLabel")}
            </Text>
            <View style={Styles.infoValueContainer}>
              <Text style={Styles.infoValue}>{userData.prenom}</Text>
            </View>
          </View>

          <View style={Styles.infoContainer}>
            <Text style={Styles.infoLabel}>
              {t("growSafe.tabsPage.ParameterPage.phoneLabel")}
            </Text>
            <View style={Styles.infoValueContainer}>
              <Text style={Styles.infoValue}>{userData.phoneNumber}</Text>
            </View>
          </View>

          <View style={Styles.infoContainer}>
            <Text style={Styles.infoLabel}>
              {t("growSafe.tabsPage.ParameterPage.emailLabel")}
            </Text>
            <View style={Styles.infoValueContainer}>
              <Text style={Styles.infoValue}>{userData.email}</Text>
            </View>
          </View>

          {/* BUTTONS */}
          <TouchableOpacity
            style={Styles.ajouterButton}
            onPress={() => router.push("/screen/AddChild")}
          >
            <Text
              style={Styles.ajouterButtonText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t("growSafe.tabsPage.ParameterPage.addChildButton")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={Styles.abonnementButton}
            onPress={() => router.push("/screen/Subscription")}
          >
            <Text
              style={Styles.ajouterButtonText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t("growSafe.tabsPage.ParameterPage.historique")}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              Styles.supprimerButton,
              isDeleting && Styles.disabledButton,
            ]}
            onPress={showDeleteConfirmation}
            disabled={isDeleting}
          >
            <Text
              style={Styles.supprimerButtonText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {isDeleting
                ? `${t("growSafe.tabsPage.ParameterPage.deletingButton")}`
                : `${t("growSafe.tabsPage.ParameterPage.deleteAccountButton")}`}
            </Text>
          </TouchableOpacity>

          {/* LANGUAGE BUTTON */}
          <TouchableOpacity
            style={Styles.languageButton}
            onPress={() => setLanguageModalVisible(true)}
          >
            <Text
              style={Styles.languageButtonText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t("growSafe.tabsPage.ParameterPage.selectLanguage")}
            </Text>
          </TouchableOpacity>

          {/* LOGOUT BUTTON */}
          <TouchableOpacity style={Styles.logoutButton} onPress={handleLogout}>
            <Text
              style={Styles.logoutButtonText}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t("growSafe.tabsPage.ParameterPage.logoutButton")}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Language Selection Modal */}
      <Modal
        transparent
        visible={languageModalVisible}
        animationType="fade"
        onRequestClose={() => setLanguageModalVisible(false)}
      >
        <View style={Styles.languageModalOverlay}>
          <View style={Styles.languageModalBox}>
            <Text style={Styles.languageModalTitle}>
              {t("growSafe.tabsPage.ParameterPage.selectLanguage")}
            </Text>

            {languages.map((language) => (
              <TouchableOpacity
                key={language.code}
                style={[
                  Styles.languageOption,
                  currentLanguage === language.code &&
                    Styles.languageOptionSelected,
                ]}
                onPress={() => changeLanguage(language.code)}
              >
                <Text
                  style={[
                    Styles.languageOptionText,
                    currentLanguage === language.code &&
                      Styles.languageOptionTextSelected,
                  ]}
                >
                  {language.name}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={Styles.languageCancelButton}
              onPress={() => setLanguageModalVisible(false)}
            >
              <Text style={Styles.languageCancelButtonText}>
                {t("growSafe.tabsPage.ParameterPage.cancel")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Custom Alert */}
      <CustomAlert
        visible={alertVisible}
        title={alertConfig.title}
        message={alertConfig.message}
        type={alertConfig.type}
        onConfirm={alertConfig.onConfirm}
        onCancel={alertConfig.onCancel}
        confirmText={alertConfig.confirmText}
        cancelText={alertConfig.cancelText}
        isLoading={alertConfig.isLoading}
      />
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#ECE378",
  },

  BabyContainer: {
    width: "100%",
    height: responsiveSize(300),
    alignItems: "center",
    justifyContent: "center",
  },

  BabyImage: {
    width: Math.min(responsiveSize(318.75), 150),
    height: Math.min(responsiveSize(487.2), 150),
    resizeMode: "contain",
    marginTop: responsiveSize(-115),
    zIndex: 5,
  },

  whiteCard: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: "80%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: responsiveSize(30),
    borderTopRightRadius: responsiveSize(30),
    overflow: "hidden",
  },

  scrollView: {
    width: "100%",
    height: "100%",
  },

  scrollContent: {
    paddingTop: responsiveSize(30),
    paddingHorizontal: responsiveSize(20),
    paddingBottom: responsiveSize(40),
    alignItems: "stretch",
  },

  title: {
    color: "#EF7E56",
    fontSize: responsiveSize(24),
    fontWeight: "bold",
    marginBottom: responsiveSize(8),
    textTransform: "uppercase",
    textAlign: "center",
    alignSelf: "center",
  },

  subtitle: {
    color: "#000",
    fontSize: responsiveSize(14),
    marginBottom: responsiveSize(20),
    textTransform: "uppercase",
    textAlign: "center",
    alignSelf: "center",
  },

  ProfilePictureContainer: {
    marginBottom: responsiveSize(20),
    alignSelf: "center",
  },

  ProfilePicture: {
    width: responsiveSize(120),
    height: responsiveSize(120),
    resizeMode: "cover",
    borderRadius: responsiveSize(60),
    borderWidth: 2,
    borderColor: "#EF7E56",
  },

  infoContainer: {
    width: "100%",
    marginBottom: responsiveSize(15),
  },

  infoLabel: {
    color: "#888",
    fontSize: responsiveSize(12),
    marginBottom: responsiveSize(5),
    fontWeight: "600",
  },

  infoValueContainer: {
    width: "100%",
    minHeight: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    paddingVertical: responsiveSize(12),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    justifyContent: "center",
  },

  infoValue: {
    color: "#21293B",
    fontSize: responsiveSize(16),
    lineHeight: responsiveSize(22),
  },

  editButton: {
    width: "100%",
    height: responsiveSize(45),
    backgroundColor: "#EF7E56",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: responsiveSize(15),
    marginTop: responsiveSize(10),
  },

  editButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(14),
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  ajouterButton: {
    alignSelf: "stretch",
    minHeight: responsiveSize(50),
    backgroundColor: "#4CAF50",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(12),
    marginBottom: responsiveSize(15),
  },
  abonnementButton: {
    alignSelf: "stretch",
    minHeight: responsiveSize(50),
    backgroundColor: "#827c44",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(12),
    marginBottom: responsiveSize(15),
  },

  ajouterButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(15),
    fontWeight: "bold",
    textAlign: "center",
    flexShrink: 1,
  },

  supprimerButton: {
    alignSelf: "stretch",
    minHeight: responsiveSize(50),
    backgroundColor: "#F44336",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(12),
    marginBottom: responsiveSize(15),
  },

  supprimerButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(15),
    fontWeight: "bold",
    textAlign: "center",
    flexShrink: 1,
  },

  languageButton: {
    alignSelf: "stretch",
    minHeight: responsiveSize(50),
    backgroundColor: "#3498db",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(12),
    marginBottom: responsiveSize(15),
  },

  languageButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(15),
    fontWeight: "bold",
    textAlign: "center",
    flexShrink: 1,
  },

  logoutButton: {
    alignSelf: "stretch",
    minHeight: responsiveSize(50),
    backgroundColor: "#FBAD91",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(12),
    marginBottom: responsiveSize(15),
  },

  logoutButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(15),
    fontWeight: "bold",
    textAlign: "center",
    flexShrink: 1,
  },

  disabledButton: {
    backgroundColor: "#CCCCCC",
    opacity: 0.7,
  },

  /* LANGUAGE MODAL STYLES */
  languageModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(20),
  },

  languageModalBox: {
    width: "100%",
    maxWidth: responsiveSize(320),
    backgroundColor: "#FFF",
    borderRadius: responsiveSize(20),
    padding: responsiveSize(25),
    alignItems: "center",
  },

  languageModalTitle: {
    fontSize: responsiveSize(20),
    fontWeight: "bold",
    color: "#EF7E56",
    marginBottom: responsiveSize(20),
    textAlign: "center",
    textTransform: "uppercase",
  },

  languageOption: {
    width: "100%",
    paddingVertical: responsiveSize(15),
    paddingHorizontal: responsiveSize(20),
    borderRadius: responsiveSize(10),
    marginBottom: responsiveSize(10),
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  languageOptionSelected: {
    backgroundColor: "#EF7E56",
    borderColor: "#EF7E56",
  },

  languageOptionText: {
    fontSize: responsiveSize(16),
    color: "#21293B",
    fontWeight: "600",
  },

  languageOptionTextSelected: {
    color: "#FFF",
    fontWeight: "bold",
  },

  languageCancelButton: {
    width: "100%",
    height: responsiveSize(45),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(22),
    justifyContent: "center",
    alignItems: "center",
    marginTop: responsiveSize(10),
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  languageCancelButtonText: {
    color: "#21293B",
    fontWeight: "bold",
    fontSize: responsiveSize(15),
  },

  /* ALERT STYLES */
  alertOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },

  alertBox: {
    width: "85%",
    maxWidth: responsiveSize(340),
    backgroundColor: "#FFF",
    borderRadius: responsiveSize(20),
    padding: responsiveSize(25),
    alignItems: "stretch",
  },

  alertTitle: {
    fontSize: responsiveSize(20),
    fontWeight: "bold",
    marginBottom: responsiveSize(10),
    textTransform: "uppercase",
    textAlign: "center",
    alignSelf: "center",
  },

  alertMessage: {
    fontSize: responsiveSize(14),
    color: "#21293B",
    textAlign: "center",
    marginBottom: responsiveSize(25),
    lineHeight: responsiveSize(20),
  },

  alertButtonContainer: {
    flexDirection: "row",
    alignSelf: "stretch",
    justifyContent: "space-between",
    gap: responsiveSize(10),
  },

  alertButton: {
    flex: 1,
    minHeight: responsiveSize(45),
    borderRadius: responsiveSize(22),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: responsiveSize(16),
    paddingVertical: responsiveSize(10),
  },

  alertConfirmButton: {
    backgroundColor: "#E04381",
  },

  alertCancelButton: {
    backgroundColor: "#F5F5F5",
    borderWidth: 1,
    borderColor: "#E0E0E0",
  },

  alertButtonText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: responsiveSize(15),
    textAlign: "center",
    width: "100%",
  },

  alertCancelButtonText: {
    color: "#21293B",
    fontWeight: "bold",
    fontSize: responsiveSize(15),
    textAlign: "center",
    width: "100%",
  },
});
