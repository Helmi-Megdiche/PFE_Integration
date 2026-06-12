import { useSession } from "@/context/ctx";
import { baseURL } from "@/lib/config";
import { updateParent } from "@/service/auth";
import * as ImagePicker from "expo-image-picker";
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
  TextInput,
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
  type?: "success" | "error" | "confirm";
  onConfirm?: () => void;
  onCancel?: () => void;
  confirmText?: string;
  cancelText?: string;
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
}: CustomAlertProps) => {
  const getTitleColor = () => {
    switch (type) {
      case "error":
        return "#FF4444";
      case "confirm":
        return "#EF7E56";
      default:
        return "#EF7E56";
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
            {type === "confirm" && (
              <TouchableOpacity
                style={[Styles.alertButton, Styles.alertCancelButton]}
                onPress={onCancel}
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
              style={[Styles.alertButton, Styles.alertConfirmButton]}
              onPress={onConfirm}
            >
              <Text
                style={Styles.alertButtonText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {confirmText}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default function UpdateProfile() {
  const { session, updateSession } = useSession();
  const { t, i18n } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [userData, setUserData] = useState({
    idp: "",
    nom: "",
    prenom: "",
    phoneNumber: "",
    email: "",
    image: "",
    motpasse: "",
  });
  const [profileImageUri, setProfileImageUri] = useState(null);
  const [imageChanged, setImageChanged] = useState(false);

  // Alert states
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertConfig, setAlertConfig] = useState({
    title: "",
    message: "",
    type: "success" as "success" | "error" | "confirm",
    onConfirm: () => {},
    onCancel: () => {},
    confirmText: "OK",
    cancelText: "Annuler",
  });

  // Load user data from session
  useEffect(() => {
    if (session?.parent) {
      const parentData = session.parent;

      const mappedData = {
        idp: parentData.idp || "",
        nom: parentData.nom || "",
        prenom: parentData.prenom || "",
        phoneNumber: parentData.phoneNumber || "",
        email: parentData.email || "",
        image: parentData.image || "",
        motpasse: "", // Don't prefill password for security
      };

      setUserData(mappedData);

      // Set profile image if exists
      if (parentData.image) {
        if (typeof parentData.image === "string") {
          if (parentData.image.startsWith("data:image")) {
            setProfileImageUri(parentData.image);
          } else if (parentData.image.includes("http")) {
            setProfileImageUri(parentData.image);
          } else {
            setProfileImageUri(`${baseURL}uploads/${parentData.image}`);
          }
        }
      }
    }
  }, [session]);

  // Show alert function
  const showAlert = (
    title: string,
    message: string,
    type: "success" | "error" | "confirm" = "success",
    onConfirm?: () => void,
    onCancel?: () => void,
    confirmText?: string,
    cancelText?: string,
  ) => {
    setAlertConfig({
      title,
      message,
      type,
      onConfirm: onConfirm || (() => setAlertVisible(false)),
      onCancel: onCancel || (() => setAlertVisible(false)),
      confirmText: confirmText || "OK",
      cancelText: cancelText || "Annuler",
    });
    setAlertVisible(true);
  };

  // Determine which image source to use
  const getProfileImageSource = () => {
    if (profileImageUri) {
      return { uri: profileImageUri };
    }
    return require("../../assets/images/ProfilePicture.png");
  };

  // Handle image picker
  const pickImage = async () => {
    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        showAlert(
          `${t("growSafe.tabsPage.UpdateProfile.permissionTitle")} `,
          `${t("growSafe.tabsPage.UpdateProfile.permissionMessage")} `,
          "error",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        // Convert to base64 data URL
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        setProfileImageUri(base64Image);
        setImageChanged(true);
        setUserData((prev) => ({ ...prev, image: base64Image }));
      }
    } catch (error) {
      console.error("Error picking image:", error);
      showAlert(
        "Erreur",
        "Impossible de sélectionner une image. Veuillez réessayer.",
        "error",
      );
    }
  };

  // Handle form input changes
  const handleInputChange = (field: string, value: string) => {
    setUserData((prev) => ({ ...prev, [field]: value }));
  };

  // Handle update profile
  const handleUpdateProfile = async () => {
    // Basic validation
    if (
      !userData.nom.trim() ||
      !userData.prenom.trim() ||
      !userData.email.trim() ||
      !userData.phoneNumber.trim()
    ) {
      showAlert(
        "Erreur",
        `${t("growSafe.tabsPage.UpdateProfile.fillFieldsError")} `,
        "error",
      );
      return;
    }

    if (!userData.idp) {
      showAlert("Erreur", "Impossible d'identifier votre compte.", "error");
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
      showAlert(
        "Erreur",
        `${t("growSafe.tabsPage.UpdateProfile.validEmailError")} `,
        "error",
      );
      return;
    }

    // Phone number validation (basic)
    if (userData.phoneNumber.length < 8) {
      showAlert(
        "Erreur",
        `${t("growSafe.tabsPage.UpdateProfile.phoneLengthError")} `,
        "error",
      );
      return;
    }

    setIsLoading(true);

    try {
      // Prepare update data
      const updateData = {
        idp: userData.idp,
        nom: userData.nom,
        prenom: userData.prenom,
        email: userData.email,
        phoneNumber: userData.phoneNumber,
      };

      // Only include password if it's not empty
      if (userData.motpasse && userData.motpasse.trim() !== "") {
        if (userData.motpasse.length < 6) {
          showAlert(
            "Erreur",
            `${t("growSafe.tabsPage.UpdateProfile.passwordLengthError")} `,
            "error",
          );
          setIsLoading(false);
          return;
        }
        updateData.motpasse = userData.motpasse;
      }

      // Only include image if it was changed
      if (imageChanged && userData.image) {
        updateData.image = userData.image;
      }

      console.log("Updating profile with data:", updateData);

      // Call update API
      const response = await updateParent(updateData);

      if (response.parent) {
        await updateSession(response.parent);
      }

      // Show success alert
      showAlert(
        `${t("growSafe.tabsPage.UpdateProfile.updateSuccessTitle")} `,
        `${t("growSafe.tabsPage.UpdateProfile.updateSuccessMessage")} `,
        "success",
        () => {
          setAlertVisible(false);
          // Reset password field for security
          setUserData((prev) => ({ ...prev, motpasse: "" }));
          setImageChanged(false);
        },
      );
    } catch (error: any) {
      console.error("Error updating profile:", error);

      let errorMessage = `${t("growSafe.tabsPage.UpdateProfile.updateErrorMessage")} `;

      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }

      showAlert("Erreur", errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Show confirmation before updating
  const showUpdateConfirmation = () => {
    showAlert(
      `${t("growSafe.tabsPage.UpdateProfile.confirmUpdateTitle")} `,
      `${t("growSafe.tabsPage.UpdateProfile.confirmUpdateMessage")} `,
      "confirm",
      handleUpdateProfile,
      () => setAlertVisible(false),
      `${t("growSafe.tabsPage.UpdateProfile.confirmUpdateButton")} `,
      `${t("growSafe.tabsPage.UpdateProfile.cancelButton")} `,
    );
  };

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
            {t("growSafe.tabsPage.UpdateProfile.title")}
          </Text>
          <Text style={Styles.subtitle}>
            {t("growSafe.tabsPage.UpdateProfile.subtitle")}
          </Text>

          {/* Profile Picture with edit button */}
          <TouchableOpacity
            style={Styles.ProfilePictureContainer}
            onPress={pickImage}
          >
            <Image
              source={getProfileImageSource()}
              style={Styles.ProfilePicture}
            />
            <View style={Styles.editImageOverlay}>
              <Text style={Styles.editImageText}>✎</Text>
            </View>
          </TouchableOpacity>
          <Text style={Styles.editImageHint}>
            {t("growSafe.tabsPage.UpdateProfile.editImageHint")}
          </Text>

          <TextInput
            style={Styles.nomInput}
            placeholder={t("growSafe.tabsPage.UpdateProfile.nomPlaceholder")}
            placeholderTextColor="#21293B"
            value={userData.nom}
            onChangeText={(text) => handleInputChange("nom", text)}
            editable={!isLoading}
          />
          <TextInput
            style={Styles.prenomInput}
            placeholder={t("growSafe.tabsPage.UpdateProfile.prenomPlaceholder")}
            placeholderTextColor="#21293B"
            value={userData.prenom}
            onChangeText={(text) => handleInputChange("prenom", text)}
            editable={!isLoading}
          />
          <TextInput
            style={Styles.phoneInput}
            placeholder={t("growSafe.tabsPage.UpdateProfile.phonePlaceholder")}
            placeholderTextColor="#21293B"
            keyboardType="phone-pad"
            value={userData.phoneNumber}
            onChangeText={(text) => handleInputChange("phoneNumber", text)}
            editable={!isLoading}
          />
          <TextInput
            style={Styles.emailInput}
            placeholder={t("growSafe.tabsPage.UpdateProfile.emailPlaceholder")}
            placeholderTextColor="#21293B"
            value={userData.email}
            onChangeText={(text) => handleInputChange("email", text)}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!isLoading}
          />
          <TextInput
            style={Styles.passwordInput}
            placeholder={t(
              "growSafe.tabsPage.UpdateProfile.passwordPlaceholder",
            )}
            placeholderTextColor="#21293B"
            secureTextEntry
            value={userData.motpasse}
            onChangeText={(text) => handleInputChange("motpasse", text)}
            editable={!isLoading}
          />

          {/* UPDATE BUTTON */}
          <TouchableOpacity
            style={[Styles.inscrireButton, isLoading && Styles.disabledButton]}
            onPress={showUpdateConfirmation}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={Styles.inscrireButtonText}>
                {t("growSafe.tabsPage.UpdateProfile.updateButton")}{" "}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>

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

  scrollView: { width: "100%", height: "100%" },

  scrollContent: {
    paddingTop: responsiveSize(30),
    paddingHorizontal: responsiveSize(20),
    paddingBottom: responsiveSize(40),
    alignItems: "center",
  },

  title: {
    color: "#EF7E56",
    fontSize: responsiveSize(24),
    fontWeight: "bold",
    marginBottom: responsiveSize(8),
    textTransform: "uppercase",
    textAlign: "center",
  },

  subtitle: {
    color: "#000",
    fontSize: responsiveSize(14),
    marginBottom: responsiveSize(20),
    textTransform: "uppercase",
    textAlign: "center",
  },

  ProfilePictureContainer: {
    marginBottom: responsiveSize(10),
    position: "relative",
  },

  ProfilePicture: {
    width: responsiveSize(120),
    height: responsiveSize(120),
    resizeMode: "cover",
    borderRadius: responsiveSize(60),
    borderWidth: 2,
    borderColor: "#EF7E56",
  },

  editImageOverlay: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#EF7E56",
    width: responsiveSize(35),
    height: responsiveSize(35),
    borderRadius: responsiveSize(17.5),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFF",
  },

  editImageText: {
    color: "#FFF",
    fontSize: responsiveSize(16),
    fontWeight: "bold",
  },

  editImageHint: {
    color: "#888",
    fontSize: responsiveSize(12),
    marginBottom: responsiveSize(20),
    fontStyle: "italic",
  },

  nomInput: inputStyle(),
  prenomInput: inputStyle(),
  phoneInput: inputStyle(),
  emailInput: inputStyle(),

  passwordInput: {
    ...inputStyle(),
    marginBottom: responsiveSize(30),
  },

  inscrireButton: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#E04381",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 40,
  },

  inscrireButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(16),
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  disabledButton: {
    backgroundColor: "#CCCCCC",
    opacity: 0.7,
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

function inputStyle() {
  return {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(10),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(15),
    borderWidth: 1,
    borderColor: "#E0E0E0",
    fontSize: responsiveSize(16),
    color: "#21293B",
  };
}
