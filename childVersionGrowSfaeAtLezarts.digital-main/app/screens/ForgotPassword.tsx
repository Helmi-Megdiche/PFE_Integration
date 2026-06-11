import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";

import {
  forgotPasswordChildApi,
  verifyResetCodeChildApi,
  resetPasswordChildApi,
} from "../api/enfantApi";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");

const scaleWidth = screenWidth / 375;
const scaleHeight = screenHeight / 812;
const scale = Math.min(scaleWidth, scaleHeight);

const responsiveSize = (size: number) => Math.round(size * scale);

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
  }, [visible, fadeAnim, scaleAnim]);

  const getAlertStyle = () => {
    switch (type) {
      case "success":
        return alertStyles.alertSuccess;
      case "error":
        return alertStyles.alertError;
      case "info":
      default:
        return alertStyles.alertInfo;
    }
  };

  const getButtonStyle = (buttonStyle?: string) => {
    switch (buttonStyle) {
      case "secondary":
        return alertStyles.buttonSecondary;
      case "cancel":
        return alertStyles.buttonCancel;
      case "primary":
      default:
        return type === "error"
          ? alertStyles.buttonError
          : type === "success"
          ? alertStyles.buttonSuccess
          : alertStyles.buttonPrimary;
    }
  };

  const getButtonTextStyle = (buttonStyle?: string) => {
    switch (buttonStyle) {
      case "secondary":
        return alertStyles.buttonSecondaryText;
      case "cancel":
        return alertStyles.buttonCancelText;
      default:
        return alertStyles.buttonPrimaryText;
    }
  };

  return (
    <Modal
      transparent={true}
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={alertStyles.alertOverlay}>
        <Animated.View
          style={[
            alertStyles.alertContainer,
            getAlertStyle(),
            {
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          <View style={alertStyles.alertHeader}>
            <Text style={alertStyles.alertTitle}>{title}</Text>

            {type === "success" && (
              <View style={alertStyles.successIcon}>
                <Text style={alertStyles.successIconText}>✓</Text>
              </View>
            )}

            {type === "error" && (
              <View style={alertStyles.errorIcon}>
                <Text style={alertStyles.errorIconText}>!</Text>
              </View>
            )}
          </View>

          <Text style={alertStyles.alertMessage}>{message}</Text>

          <View style={alertStyles.alertButtons}>
            {buttons.map((button, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  alertStyles.alertButton,
                  getButtonStyle(button.style),
                  buttons.length > 1 && alertStyles.multipleButtons,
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
                    alertStyles.alertButtonText,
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

const ForgotPassword = () => {
  const navigation = useNavigation<any>();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<"success" | "error" | "info">(
    "info"
  );
  const [alertButtons, setAlertButtons] = useState<
    Array<{
      text: string;
      onPress: () => void;
      style?: "primary" | "secondary" | "cancel";
    }>
  >([{ text: "OK", onPress: () => {}, style: "primary" }]);

  const goBackToLogin = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("signin");
    }
  };

  const showAlert = (
    title: string,
    message: string,
    type: "success" | "error" | "info" = "info",
    buttons?: Array<{
      text: string;
      onPress: () => void;
      style?: "primary" | "secondary" | "cancel";
    }>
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

  const handleSendCode = async () => {
    if (!email) {
      showAlert("Erreur", "Veuillez entrer votre adresse email", "error");
      return;
    }

    if (!email.includes("@") || !email.includes(".")) {
      showAlert("Erreur", "Veuillez entrer une adresse email valide", "error");
      return;
    }

    setIsLoading(true);

    try {
      await forgotPasswordChildApi(email);

      setStep(2);

      showAlert(
        "Succès",
        "Code de vérification envoyé ! Vérifiez votre email.",
        "success"
      );
    } catch (error: any) {
      showAlert("Erreur", error?.message || "Échec de l'envoi du code", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!code) {
      showAlert("Erreur", "Veuillez entrer le code de vérification", "error");
      return;
    }

    if (code.length !== 6) {
      showAlert("Erreur", "Le code doit contenir 6 chiffres", "error");
      return;
    }

    setIsLoading(true);

    try {
      await verifyResetCodeChildApi(email, code);
      setStep(3);
    } catch (error: any) {
      console.log(error);
      showAlert("Erreur", error?.message || "Code invalide ou expiré", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || !confirmPassword) {
      showAlert("Erreur", "Veuillez remplir tous les champs", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      showAlert("Erreur", "Les mots de passe ne correspondent pas", "error");
      return;
    }

    if (newPassword.length < 6) {
      showAlert(
        "Erreur",
        "Le mot de passe doit contenir au moins 6 caractères",
        "error"
      );
      return;
    }

    setIsLoading(true);

    try {
      await resetPasswordChildApi(email, code, newPassword);

      showAlert(
        "Succès",
        "Mot de passe réinitialisé avec succès !",
        "success",
        [
          {
            text: "OK",
            onPress: goBackToLogin,
            style: "primary",
          },
        ]
      );
    } catch (error: any) {
      console.log(error);
      showAlert(
        "Erreur",
        error?.message || "Échec de la réinitialisation du mot de passe",
        "error"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const renderProgress = () => {
    return (
      <View style={Styles.progressContainer}>
        {[1, 2, 3].map((item) => (
          <View
            key={item}
            style={[
              Styles.progressDot,
              step >= item && Styles.progressDotActive,
            ]}
          />
        ))}
      </View>
    );
  };

  const renderStep1 = () => (
    <View style={Styles.stepContainer}>
      <Text style={Styles.stepLabel}>ÉTAPE 1/3</Text>
      <Text style={Styles.title}>MOT DE PASSE OUBLIÉ</Text>
      <Text style={Styles.subtitle}>
        Entrez votre email pour recevoir un code de vérification.
      </Text>

      {renderProgress()}

      <TextInput
        style={Styles.input}
        placeholder="Adresse email"
        placeholderTextColor="#21293B"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <TouchableOpacity
        style={[Styles.mainButton, isLoading && Styles.mainButtonDisabled]}
        onPress={handleSendCode}
        disabled={isLoading}
        activeOpacity={0.8}
      >
        <Text style={Styles.mainButtonText}>
          {isLoading ? "ENVOI..." : "ENVOYER LE CODE"}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep2 = () => (
    <View style={Styles.stepContainer}>
      <Text style={Styles.stepLabel}>ÉTAPE 2/3</Text>
      <Text style={Styles.title}>VÉRIFICATION</Text>
      <Text style={Styles.subtitle}>
        Entrez le code à 6 chiffres envoyé à {email}
      </Text>

      {renderProgress()}

      <TextInput
        style={Styles.input}
        placeholder="Code à 6 chiffres"
        placeholderTextColor="#21293B"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
      />

      <View style={Styles.rowButtons}>
        <TouchableOpacity
          style={[Styles.secondaryButton, Styles.halfButton]}
          onPress={() => setStep(1)}
          activeOpacity={0.8}
        >
          <Text style={Styles.secondaryButtonText}>RETOUR</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            Styles.mainButton,
            Styles.halfButton,
            isLoading && Styles.mainButtonDisabled,
          ]}
          onPress={handleVerifyCode}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          <Text style={Styles.mainButtonText}>
            {isLoading ? "..." : "VÉRIFIER"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={Styles.resendButton}
        onPress={handleSendCode}
        disabled={isLoading}
        activeOpacity={0.7}
      >
        <Text style={Styles.resendText}>Renvoyer le code</Text>
      </TouchableOpacity>
    </View>
  );

  const renderStep3 = () => (
    <View style={Styles.stepContainer}>
      <Text style={Styles.stepLabel}>ÉTAPE 3/3</Text>
      <Text style={Styles.title}>NOUVEAU MOT DE PASSE</Text>
      <Text style={Styles.subtitle}>
        Créez un nouveau mot de passe sécurisé.
      </Text>

      {renderProgress()}

      <TextInput
        style={Styles.input}
        placeholder="Nouveau mot de passe"
        placeholderTextColor="#21293B"
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
      />

      <TextInput
        style={Styles.input}
        placeholder="Confirmer le mot de passe"
        placeholderTextColor="#21293B"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
      />

      <View style={Styles.rowButtons}>
        <TouchableOpacity
          style={[Styles.secondaryButton, Styles.halfButton]}
          onPress={() => setStep(2)}
          activeOpacity={0.8}
        >
          <Text style={Styles.secondaryButtonText}>RETOUR</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            Styles.mainButton,
            Styles.halfButton,
            isLoading && Styles.mainButtonDisabled,
          ]}
          onPress={handleResetPassword}
          disabled={isLoading}
          activeOpacity={0.8}
        >
          <Text style={Styles.mainButtonText}>
            {isLoading ? "..." : "VALIDER"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={Styles.container}>
      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        buttons={alertButtons}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={Styles.keyboardAvoid}
      >
        <ScrollView
          contentContainerStyle={Styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={Styles.whiteCard}>
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}

            <TouchableOpacity
              style={Styles.loginLinkContainer}
              onPress={goBackToLogin}
              activeOpacity={0.7}
            >
              <Text style={Styles.loginLinkText}>
                Vous avez déjà un compte ?{" "}
                <Text style={Styles.loginLinkBold}>Se connecter</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  keyboardAvoid: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: responsiveSize(20),
    paddingVertical: responsiveSize(40),
  },

  whiteCard: {
    width: "100%",
    minHeight: screenHeight * 0.55,
    backgroundColor: "#FFFFFF",
    paddingTop: responsiveSize(28),
    paddingHorizontal: responsiveSize(0),
    paddingBottom: responsiveSize(35),
    alignItems: "center",
    justifyContent: "center",
  },

  stepContainer: {
    width: "100%",
    alignItems: "center",
  },

  stepLabel: {
    color: "#E04381",
    fontSize: responsiveSize(13),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: responsiveSize(8),
  },

  title: {
    color: "#EF7E56",
    fontSize: responsiveSize(23),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: responsiveSize(8),
    textTransform: "uppercase",
  },

  subtitle: {
    color: "#21293B",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
    textAlign: "center",
    lineHeight: responsiveSize(20),
    marginBottom: responsiveSize(18),
    paddingHorizontal: responsiveSize(6),
  },

  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: responsiveSize(24),
    gap: responsiveSize(8),
  },

  progressDot: {
    width: responsiveSize(38),
    height: responsiveSize(7),
    borderRadius: responsiveSize(10),
    backgroundColor: "#E0E0E0",
  },

  progressDotActive: {
    backgroundColor: "#E04381",
  },

  input: {
    width: "100%",
    height: responsiveSize(52),
    backgroundColor: "#F5F5F5",
    borderRadius: responsiveSize(12),
    paddingHorizontal: responsiveSize(15),
    marginBottom: responsiveSize(16),
    fontSize: responsiveSize(14),
    color: "#21293B",
    borderWidth: 1,
    borderColor: "#E0E0E0",
    fontFamily: "Poppins",
  },

  mainButton: {
    width: "100%",
    height: responsiveSize(52),
    backgroundColor: "#E04381",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: responsiveSize(14),
    shadowColor: "#000",
    shadowOffset: { width: 0, height: responsiveSize(3) },
    shadowOpacity: 0.15,
    shadowRadius: responsiveSize(4),
    elevation: 4,
  },

  mainButtonDisabled: {
    backgroundColor: "#CCCCCC",
  },

  mainButtonText: {
    color: "#FFFFFF",
    fontSize: responsiveSize(15),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  rowButtons: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: responsiveSize(10),
  },

  halfButton: {
    width: "48%",
  },

  secondaryButton: {
    height: responsiveSize(52),
    backgroundColor: "transparent",
    borderRadius: responsiveSize(25),
    justifyContent: "center",
    alignItems: "center",
    borderWidth: responsiveSize(2),
    borderColor: "#E04381",
  },

  secondaryButtonText: {
    color: "#E04381",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
    fontWeight: "bold",
    textTransform: "uppercase",
  },

  resendButton: {
    paddingVertical: responsiveSize(10),
    paddingHorizontal: responsiveSize(10),
    marginBottom: responsiveSize(5),
  },

  resendText: {
    color: "#EF7E56",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
    fontWeight: "bold",
  },

  loginLinkContainer: {
    marginTop: responsiveSize(10),
    paddingVertical: responsiveSize(10),
  },

  loginLinkText: {
    color: "#21293B",
    fontSize: responsiveSize(14),
    fontFamily: "Poppins",
    textAlign: "center",
  },

  loginLinkBold: {
    fontWeight: "bold",
    color: "#E04381",
  },
});

const alertStyles = StyleSheet.create({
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

export default ForgotPassword;