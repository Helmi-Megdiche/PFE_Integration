import { useState, useCallback } from "react";
import {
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
import { useTranslation } from "react-i18next";
import { useSession } from "@/context/ctx";
import axiosInstance from "@/lib/config";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const scaleWidth = screenWidth / 375;
const scaleHeight = screenHeight / 812;
const scale = Math.min(scaleWidth, scaleHeight);

const responsiveSize = (size: number) => Math.round(size * scale);

export default function AddChild() {
  const { t } = useTranslation();
  const { session } = useSession();

  // ✅ INPUT 1 = idenf (child identifier used in URL param)
  const [childId, setChildId] = useState("");

  // ✅ INPUT 2 = uniqueCode (sent in body)
  const [uniqueCode, setUniqueCode] = useState("");

  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const openAlert = useCallback((message: string, success: boolean) => {
    setAlertMessage(message);
    setIsSuccess(success);
    setShowAlert(true);
  }, []);

  const closeAlert = useCallback(() => setShowAlert(false), []);

  const handleLinkChild = useCallback(async () => {
    // Validation
    if (!childId.trim()) {
      openAlert(t("growSafe.screen.AddChild.errorChildId"), false);
      return;
    }

    if (!uniqueCode.trim()) {
      openAlert(t("growSafe.screen.AddChild.errorUniqueCode"), false);
      return;
    }

    // Get parent ID from session (idp)
    const parentId = session?.parent?.idp;
    if (!parentId) {
      openAlert(t("growSafe.screen.AddChild.errorNoParent"), false);
      return;
    }

    setIsLoading(true);

    try {
      // ✅ backend: router.post("/link/:idp/:idenf", linkEnfantToParent);
      // -> idp + idenf in URL, uniqueCode in body
      await axiosInstance.post(`/parents/link/${parentId}/${childId}`, {
        uniqueCode,
      });

      openAlert(t("growSafe.screen.AddChild.successMessage"), true);

      // Clear inputs on success
      setChildId("");
      setUniqueCode("");
    } catch (error: any) {
      let errorMessage = t("growSafe.screen.AddChild.errorGeneric");

      const status = error?.response?.status;
      const serverError = error?.response?.data?.error;

      switch (status) {
        case 400:
          errorMessage =
            serverError || t("growSafe.screen.AddChild.errorInvalidCode");
          break;
        case 404:
          errorMessage = t("growSafe.screen.AddChild.errorNotFound");
          break;
        case 409:
          errorMessage = t("growSafe.screen.AddChild.errorAlreadyLinked");
          break;
        default:
          errorMessage = serverError || errorMessage;
      }

      openAlert(errorMessage, false);
    } finally {
      setIsLoading(false);
    }
  }, [childId, uniqueCode, session, t, openAlert]);

  const alertTitle = isSuccess
    ? t("growSafe.screen.AddChild.alertSuccess")
    : t("growSafe.screen.AddChild.alertTitle");

  const buttonLabel = isLoading
    ? t("growSafe.screen.AddChild.linking")
    : t("growSafe.screen.AddChild.linkButton");

  return (
    <View style={styles.container}>
      {/* Baby Image */}
      <View style={styles.BabyContainer}>
        <Image
          source={require("../../../assets/images/SecondeBaby.png")}
          style={styles.BabyImage}
        />
      </View>

      {/* White Card */}
      <View style={styles.whiteCard}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          <Text style={styles.title}>{t("growSafe.screen.AddChild.title")}</Text>
          <Text style={styles.subtitle}>
            {t("growSafe.screen.AddChild.subtitle")}
          </Text>

          {/* Input 1: idenf (used in URL param) */}
          <TextInput
            style={styles.phoneInput}
            placeholder={t("growSafe.screen.AddChild.childIdPlaceholder")}
            placeholderTextColor="#21293B"
            keyboardType="numeric"
            value={childId}
            onChangeText={setChildId}
          />

          {/* Input 2: uniqueCode (sent in body) */}
          <TextInput
            style={styles.phoneInput}
            placeholder={t("growSafe.screen.AddChild.UniqueCodePlaceholder")}
            placeholderTextColor="#21293B"
            keyboardType="default"
            value={uniqueCode}
            onChangeText={setUniqueCode}
          />

          {/* Link Button */}
          <TouchableOpacity
            style={[styles.inscrireButton, isLoading && styles.disabledButton]}
            onPress={handleLinkChild}
            disabled={isLoading}
          >
            <Text style={styles.inscrireButtonText}>{buttonLabel}</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Custom Alert Modal */}
      <Modal transparent visible={showAlert} animationType="fade">
        <View style={styles.alertOverlay}>
          <View style={styles.alertBox}>
            <Text style={[styles.alertTitle, isSuccess && styles.successTitle]}>
              {alertTitle}
            </Text>

            <Text style={styles.alertMessage}>{alertMessage}</Text>

            <TouchableOpacity
              style={[styles.alertButton, isSuccess && styles.successButton]}
              onPress={closeAlert}
            >
              <Text style={styles.alertButtonText}>
                {t("growSafe.screen.AddChild.alertButton")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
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
    width: Math.min(responsiveSize(318.75), 220),
    height: Math.min(responsiveSize(487.2), 220),
    resizeMode: "contain",
    marginTop: responsiveSize(140),
    zIndex: 5,
  },

  whiteCard: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: "60%",
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: responsiveSize(30),
    borderTopRightRadius: responsiveSize(30),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 10,
  },

  scrollView: {
    width: "100%",
    height: "100%",
  },

  scrollContent: {
    paddingTop: responsiveSize(30),
    paddingHorizontal: responsiveSize(25),
    paddingBottom: responsiveSize(40),
    alignItems: "center",
  },

  title: {
    color: "#EF7E56",
    fontSize: responsiveSize(24),
    fontWeight: "bold",
    marginBottom: responsiveSize(8),
    textTransform: "uppercase",
  },

  subtitle: {
    color: "#666",
    fontSize: responsiveSize(14),
    marginBottom: responsiveSize(30),
    textAlign: "center",
  },

  phoneInput: {
    width: "100%",
    height: responsiveSize(55),
    backgroundColor: "#F8F9FA",
    borderRadius: responsiveSize(12),
    paddingHorizontal: responsiveSize(20),
    marginBottom: responsiveSize(15),
    borderWidth: 1,
    borderColor: "#E9ECEF",
    fontSize: responsiveSize(16),
    color: "#212529",
  },

  inscrireButton: {
    width: "100%",
    height: responsiveSize(55),
    backgroundColor: "#E04381",
    borderRadius: responsiveSize(28),
    justifyContent: "center",
    alignItems: "center",
    marginTop: responsiveSize(15),
    shadowColor: "#E04381",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },

  disabledButton: {
    backgroundColor: "#ADB5BD",
    shadowOpacity: 0.1,
  },

  inscrireButtonText: {
    color: "#FFF",
    fontSize: responsiveSize(18),
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  // Alert Styles
  alertOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },

  alertBox: {
    width: "85%",
    backgroundColor: "#FFF",
    borderRadius: responsiveSize(24),
    padding: responsiveSize(30),
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },

  alertTitle: {
    fontSize: responsiveSize(22),
    fontWeight: "bold",
    color: "#EF7E56",
    marginBottom: responsiveSize(12),
    textTransform: "uppercase",
  },

  successTitle: {
    color: "#4CAF50",
  },

  alertMessage: {
    fontSize: responsiveSize(16),
    color: "#495057",
    textAlign: "center",
    marginBottom: responsiveSize(25),
    lineHeight: responsiveSize(22),
  },

  alertButton: {
    width: "100%",
    height: responsiveSize(50),
    backgroundColor: "#E04381",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
  },

  successButton: {
    backgroundColor: "#4CAF50",
  },

  alertButtonText: {
    color: "#FFF",
    fontWeight: "bold",
    fontSize: responsiveSize(16),
    textTransform: "uppercase",
  },
});
