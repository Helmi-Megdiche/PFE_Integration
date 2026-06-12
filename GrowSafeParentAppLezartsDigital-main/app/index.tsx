import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Dimensions, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const Index = () => {
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const { t, i18n } = useTranslation();

  const [languageModalVisible, setLanguageModalVisible] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState("ar-AR");

  useEffect(() => {
    AsyncStorage.getItem("language").then((savedLanguage) => {
      if (savedLanguage) {
        setCurrentLanguage(savedLanguage);
        i18n.changeLanguage(savedLanguage);
      }
    });
  }, []);

  const changeLanguage = async (langCode: string) => {
    await AsyncStorage.setItem("language", langCode);
    await i18n.changeLanguage(langCode);
    setCurrentLanguage(langCode);
    setLanguageModalVisible(false);
  };

  const languages = [
    { code: 'en-US', name: 'English' },
    { code: 'fr-FR', name: 'Français' },
    { code: 'ar-AR', name: 'العربية' }
  ];

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  return (
    <View style={Styles.container}>

      {/* 🌍 LANGUAGE BUTTON (TOP RIGHT) */}
      <TouchableOpacity
        style={Styles.languageFloatingButton}
        onPress={() => setLanguageModalVisible(true)}
      >
        <Text style={Styles.languageIcon}>🌍</Text>
      </TouchableOpacity>

      {/* Centered Logo */}
      <View style={Styles.logoContainer}>
        <Image
          source={require('../assets/images/FirstLogo.png')}
          style={Styles.logo}
        />
      </View>

      {/* Bottom Button */}
      <View style={Styles.bottomContainer}>
        <Link href="/(auth)/WelcomePage" asChild>
          <TouchableOpacity
            style={[
              Styles.buttonpage,
              { transform: [{ scale: primaryButtonScale }] },
            ]}
            onPressIn={handlePrimaryPressIn}
            onPressOut={handlePrimaryPressOut}
            activeOpacity={0.85}
          >
            <Text
              style={Styles.buttonText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {t("auth.welcome.getStarted", "Get Started")}
            </Text>
          </TouchableOpacity>
        </Link>
      </View>

      {/* 🌍 LANGUAGE MODAL */}
      <Modal transparent visible={languageModalVisible} animationType="fade">
        <View style={Styles.modalOverlay}>
          <View style={Styles.modalBox}>
            <Text style={Styles.modalTitle}>Select Language</Text>

            {languages.map((lang) => (
              <TouchableOpacity
                key={lang.code}
                style={[
                  Styles.languageOption,
                  currentLanguage === lang.code && Styles.languageSelected
                ]}
                onPress={() => changeLanguage(lang.code)}
              >
                <Text
                  style={[
                    Styles.languageText,
                    currentLanguage === lang.code && Styles.languageTextSelected
                  ]}
                >
                  {lang.name}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={Styles.cancelButton}
              onPress={() => setLanguageModalVisible(false)}
            >
              <Text style={Styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
};

const Styles = StyleSheet.create({
  container:{
    flex:1,
    backgroundColor:"#ECE378",
    paddingHorizontal: screenWidth * 0.05,
  },

  /* 🌍 Floating Language Button */
  languageFloatingButton: {
    position: 'absolute',
    top: screenHeight * 0.06,
    right: screenWidth * 0.05,
    backgroundColor: '#FFFFFF',
    width: 45,
    height: 45,
    borderRadius: 22.5,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    zIndex: 10,
  },

  languageIcon: {
    fontSize: 20,
  },

  logoContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  logo: {
    width: Math.min(screenWidth * 0.4, 200),
    height: Math.min(screenWidth * 0.4, 200),
    resizeMode: "contain",
  },

  bottomContainer: {
    alignSelf: "stretch",
    alignItems: "stretch",
    paddingHorizontal: screenWidth * 0.08,
    paddingBottom: screenHeight * 0.06,
  },

  buttonpage:{
    backgroundColor:"#6FA3D9",
    paddingVertical: screenHeight * 0.02,
    paddingHorizontal: screenWidth * 0.08,
    borderRadius: 60,
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    minHeight: screenHeight * 0.065,
    marginBottom: 40,
  },

  buttonText:{
    color: "#FFFFFF",
    fontSize: Math.max(screenWidth * 0.045, 14),
    fontWeight: "bold",
    textAlign: "center",
    width: "100%",
  },

  /* MODAL */
  modalOverlay: {
    flex:1,
    backgroundColor:'rgba(0,0,0,0.4)',
    justifyContent:'center',
    alignItems:'center',
  },

  modalBox: {
    width:'80%',
    maxWidth: 340,
    backgroundColor:'#FFF',
    borderRadius:20,
    padding:25,
    alignItems:'stretch',
  },

  modalTitle: {
    fontSize:18,
    fontWeight:'bold',
    marginBottom:15,
  },

  languageOption: {
    width:'100%',
    padding:12,
    borderRadius:10,
    backgroundColor:'#F5F5F5',
    marginBottom:10,
    alignItems:'center',
  },

  languageSelected: {
    backgroundColor:'#6FA3D9',
  },

  languageText: {
    fontSize:16,
    fontWeight:'600',
  },

  languageTextSelected: {
    color:'#FFF',
  },

  cancelButton: {
    marginTop:10,
  },

  cancelText: {
    fontWeight:'bold',
    color:'#333',
  }
});

export default Index;
