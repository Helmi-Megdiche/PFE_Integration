import React, { useState } from 'react';
import { Text, StyleSheet, View, Image, Dimensions, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from './App';
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'Landing'>;

export default function LandingPage({ navigation }: Props) {
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);
  const { t, i18n } = useTranslation();

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const changeLanguage = async (language: string) => {
    try {
      await AsyncStorage.setItem("language", language);
      await i18n.changeLanguage(language);
      setIsLanguageOpen(false);
    } catch (error) {
      console.log("Error changing language:", error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.languageWrapper}>
        <TouchableOpacity
          style={styles.languageButton}
          onPress={() => setIsLanguageOpen(prev => !prev)}
          activeOpacity={0.85}
        >
          <Text style={styles.languageButtonText}>{t("language")} ▾</Text>
        </TouchableOpacity>

        {isLanguageOpen && (
          <View style={styles.dropdownMenu}>
            <TouchableOpacity
              style={styles.dropdownItem}
              activeOpacity={0.85}
              onPress={() => changeLanguage('ar-AR')}
            >
              <Text style={styles.dropdownItemText}>
                العربية {i18n.language === 'ar-AR' ? '✓' : ''}
              </Text>
            </TouchableOpacity>

            <View style={styles.dropdownDivider} />

            <TouchableOpacity
              style={styles.dropdownItem}
              activeOpacity={0.85}
              onPress={() => changeLanguage('en-US')}
            >
              <Text style={styles.dropdownItemText}>
                English {i18n.language === 'en-US' ? '✓' : ''}
              </Text>
            </TouchableOpacity>

            <View style={styles.dropdownDivider} />

            <TouchableOpacity
              style={styles.dropdownItem}
              activeOpacity={0.85}
              onPress={() => changeLanguage('fr-FR')}
            >
              <Text style={styles.dropdownItemText}>
                Français {i18n.language === 'fr-FR' ? '✓' : ''}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Centered Logo */}
      <View style={styles.logoContainer}>
        <Image source={require('./assets/images/launcherPicture.png')} style={styles.logo} />
      </View>

      {/* Bottom Button */}
      <View style={styles.bottomContainer}>
        <TouchableOpacity
          style={[styles.buttonpage, { transform: [{ scale: primaryButtonScale }] }]}
          onPressIn={handlePrimaryPressIn}
          onPressOut={handlePrimaryPressOut}
          onPress={() => navigation.navigate('signin')}
          activeOpacity={0.85}
        >
          <Text style={styles.buttonText}>{t("LandingPage.buttonOne")}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ECE378',
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  languageWrapper: {
    position: 'absolute',
    top:70,
    right: 20,
    zIndex: 20,
  },
  languageButton: {
    borderColor: '#e0c843',
    borderWidth: 2,
    backgroundColor: '#e0c843',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  languageButtonText: {
    color: '#EF7E56',
    fontWeight: '900',
    fontSize: 16,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 48,
    right: 0,
    backgroundColor: '#000000',
    borderColor: '#EF7E56',
    borderWidth: 2,
    borderRadius: 12,
    overflow: 'hidden',
    minWidth: 130,
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    
  },
  dropdownItemText: {
    color: '#EF7E56',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#F1F1F1',
  },
  logoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logo: {
    width: Math.min(screenWidth * 1, 700),
    height: Math.min(screenWidth * 1, 700),
    resizeMode: 'contain',
  },
  bottomContainer: {
    alignItems: 'center',
    paddingBottom: screenHeight * 0.06,
  },
  buttonpage: {
    backgroundColor: '#6FA3D9',
    paddingVertical: screenHeight * 0.02,
    paddingHorizontal: screenWidth * 0.05,
    borderRadius: 60,
    width: Math.min(screenWidth * 0.35, 200),
    alignItems: 'center',
    marginBottom: 40,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: Math.max(screenWidth * 0.03, 10),
    fontWeight: 'bold',
  },
});