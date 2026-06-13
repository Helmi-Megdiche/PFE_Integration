import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Image,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { useAuth } from '../context/AuthProvider';
import { getEnfantByIdApi } from '../api/enfantApi';
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DrawerActions } from '@react-navigation/native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
type Props = NativeStackScreenProps<RootStackParamList, 'ParametrePage'>;

const cleanUniqueCode = (value: any) => {
  if (value === null || value === undefined) return '';

  const stringValue = String(value).trim();

  if (
    stringValue === '' ||
    stringValue === '0' ||
    stringValue.toLowerCase() === 'null' ||
    stringValue.toLowerCase() === 'undefined'
  ) {
    return '';
  }

  return stringValue;
};

export default function ParametrePage({ navigation }: Props) {
  const { user, logout, setUser } = useAuth();
  const { t, i18n } = useTranslation();

  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [accountId, setAccountId] = useState<number>(user?.idenf ?? 4);
  const [uniqueCode, setUniqueCode] = useState<string>(cleanUniqueCode(user?.uniqueCode));
  const [score, setScore] = useState<number>(user?.score ?? 0);
  const [isLanguageOpen, setIsLanguageOpen] = useState(false);

  useEffect(() => {
    setAccountId(user?.idenf ?? 4);
    setUniqueCode(cleanUniqueCode(user?.uniqueCode));
    setScore(user?.score ?? 0);
  }, [user]);

  useEffect(() => {
    const syncChildData = async () => {
      try {
        if (!user?.idenf || !user?.token) return;

        const data = await getEnfantByIdApi(user.idenf, user.token);

        const fetchedUniqueCode = cleanUniqueCode(
          data?.uniqueCode ??
            data?.enfant?.uniqueCode ??
            data?.user?.uniqueCode
        );

        const fetchedId =
          data?.idenf ??
          data?.enfant?.idenf ??
          data?.user?.idenf ??
          user?.idenf ??
          4;

        const fetchedScore =
          data?.score ??
          data?.enfant?.score ??
          data?.user?.score ??
          user?.score ??
          0;

        setAccountId(fetchedId);
        setUniqueCode(fetchedUniqueCode);
        setScore(fetchedScore);

        setUser((prev) => {
          if (!prev) return prev;

          return {
            ...prev,
            idenf: fetchedId,
            uniqueCode: fetchedUniqueCode,
            score: fetchedScore,
          };
        });
      } catch (error) {
        setAccountId(user?.idenf ?? 4);
        setUniqueCode(cleanUniqueCode(user?.uniqueCode));
        setScore(user?.score ?? 0);
      }
    };

    syncChildData();
  }, [user?.idenf, user?.token, setUser]);

  const onLogout = () => {
    setConfirmLogout(true);
  };

  const handleConfirmLogout = async () => {
    try {
      setConfirmLogout(false);
      await logout();
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const onGiveAccess = () => {
    // TODO: give access logic
  };

  const onUpdateAccount = () => {
    // TODO: update account logic
  };

  const changeLanguage = async (language: string) => {
    try {
      await AsyncStorage.setItem("language", language);
      await i18n.changeLanguage(language);
      setIsLanguageOpen(false);
    } catch (error) {
      console.log("Error changing language:", error);
    }
  };

  const getCurrentLanguageLabel = () => {
    if (i18n.language === 'ar-AR') return 'العربية';
    if (i18n.language === 'fr-FR') return 'Français';
    return 'English';
  };

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  return (
    <SafeAreaView style={styles.container}>
      {confirmLogout ? (
        <View style={styles.logoutOverlay}>
          <View style={styles.logoutDialog}>
            <Text style={styles.logoutDialogTitle}>{t("screens.Parametre.logoutTitle")}</Text>
            <Text style={styles.logoutDialogMessage}>{t("screens.Parametre.logoutMessage")}</Text>
            <View style={styles.logoutDialogActions}>
              <TouchableOpacity
                style={styles.logoutCancelBtn}
                onPress={() => setConfirmLogout(false)}
              >
                <Text style={styles.logoutCancelText}>{t("screens.Parametre.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.logoutConfirmBtn} onPress={() => void handleConfirmLogout()}>
                <Text style={styles.logoutConfirmText}>{t("screens.Parametre.yes")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      ) : null}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        <Image
          source={require('../../assets/images/ligneOneMessenger.png')}
          style={styles.lineLeft}
        />
        <Image
          source={require('../../assets/images/lignerightSecondeWelcome.png')}
          style={styles.lineRight}
        />

        {/* HEADER BUTTONS */}
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.burgerButton}
            activeOpacity={0.8}
            onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
          >
            <Text style={styles.burgerText}>☰</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.85}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonIcon}>←</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.imageWrapper}>
          <Image
            source={require('../../assets/images/ParametrePicture.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.Parametre.title")}</Text>

            <View style={styles.topButtons}>
              <TouchableOpacity
                style={styles.logoutButton}
                activeOpacity={0.85}
                onPress={onLogout}
              >
                <Text style={styles.logoutButtonText}>{t("screens.Parametre.logoutButton")}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.accessButton}
                activeOpacity={0.85}
                onPressIn={handlePrimaryPressIn}
                onPressOut={handlePrimaryPressOut}
                onPress={() => navigation.navigate('Access')}
              >
                <Text style={styles.accessButtonText}>{t("screens.Parametre.accessButton")}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.copyBtn}
                onPressIn={handlePrimaryPressIn}
                onPressOut={handlePrimaryPressOut}
                onPress={() => navigation.navigate('UpdatePage')}
                activeOpacity={0.85}
              >
                <Text style={styles.copyBtnText}>{t("screens.Parametre.updateAccountButton")}</Text>
              </TouchableOpacity>

              <View style={styles.languageWrapper}>
                <TouchableOpacity
                  style={styles.copyBtn}
                  onPressIn={handlePrimaryPressIn}
                  onPressOut={handlePrimaryPressOut}
                  onPress={() => setIsLanguageOpen(prev => !prev)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.copyBtnText}>
                    {t("language")} ▾
                  </Text>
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
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.zoneBox}>
                <Text style={styles.zoneTitle}>{t("screens.Parametre.accountInfoTitle")}</Text>

                <View style={styles.infoRow}>
                  <View style={styles.iconCircle}>
                    <Text style={styles.iconText}>🆔</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>{t("screens.Parametre.accountIdLabel")}</Text>
                    <Text style={styles.infoValue}>{accountId}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <View style={styles.iconCircle}>
                    <Text style={styles.iconText}>🔑</Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>{t("screens.Parametre.uniqueFieldLabel")}</Text>
                    <Text style={styles.infoValue}>{uniqueCode}</Text>
                  </View>

                  <TouchableOpacity style={styles.copyBtn} activeOpacity={0.85}>
                    <Text style={styles.copyBtnText}>{t("screens.Parametre.copyButton")}</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <View style={styles.iconCircle}>
                    <Text style={styles.iconText}>⭐</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>{t("screens.Parametre.scoreLabel")}</Text>
                    <Text style={styles.infoValue}>{score}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.infoRow}>
                  <View style={styles.iconCircle}>
                    <Text style={styles.iconText}>🌐</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>{t("language")}</Text>
                    <Text style={styles.infoValue}>{getCurrentLanguageLabel()}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const CARD_HEIGHT = screenHeight * 0.68;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ECE378',
  },

  headerButtons: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 30,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 9999,
    elevation: 9999,
  },

  burgerButton: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },

  burgerText: {
    color: '#000000',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 40,
  },

  backButton: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButtonIcon: {
    color: '#000000',
    fontSize: 70,
    fontWeight: '800',
    lineHeight: 50,
    marginTop: -20,
  },

  lineLeft: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: screenWidth * 0.6,
    resizeMode: 'contain',
    zIndex: -1,
  },

  lineRight: {
    position: 'absolute',
    bottom: 600,
    right: -50,
    width: screenWidth * 0.6,
    resizeMode: 'contain',
    zIndex: -1,
  },

  imageWrapper: {
    flex: 1,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.75, 380),
    height: 380,
    resizeMode: 'contain',
  },

  cardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: -60,
  },

  card: {
    height: CARD_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -5 },
    elevation: 10,
  },

  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 14,
    color: '#EF7E56',
  },

  topButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },

  logoutButton: {
    flex: 1,
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  logoutButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 13,
  },

  accessButton: {
    flex: 1,
    backgroundColor: '#ECE378',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  accessButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 13,
  },

  actionRow: {
    marginTop: 10,
    marginBottom: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 12,
  },

  languageWrapper: {
    position: 'relative',
  },

  dropdownMenu: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderColor: '#E04381',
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
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
    textAlign: 'center',
  },

  dropdownDivider: {
    height: 1,
    backgroundColor: '#F1F1F1',
  },

  list: {
    flex: 1,
  },

  listContent: {
    paddingBottom: 18,
  },

  zoneBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 18,
    padding: 14,
  },

  zoneTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#6FA3D9',
    marginBottom: 10,
    textAlign: 'center',
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },

  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F1F1F1',
  },

  iconText: {
    fontSize: 18,
  },

  infoLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#666',
  },

  infoValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#222',
    marginTop: 2,
  },

  divider: {
    height: 1,
    backgroundColor: '#E9E9E9',
  },

  copyBtn: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
  },

  copyBtnText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
  },

  logoutOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    padding: 24,
  },

  logoutDialog: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 340,
  },

  logoutDialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#222',
    marginBottom: 8,
  },

  logoutDialogMessage: {
    fontSize: 15,
    color: '#444',
    lineHeight: 22,
    marginBottom: 20,
  },

  logoutDialogActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },

  logoutCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },

  logoutCancelText: {
    color: '#666',
    fontWeight: '700',
    fontSize: 15,
  },

  logoutConfirmBtn: {
    backgroundColor: '#E04381',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },

  logoutConfirmText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 15,
  },
});