import React, { useEffect, useMemo, useState } from 'react';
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
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { getGiftByIdChildApi, updateGiftApi, type Gift as ApiGift } from '../api/giftApi';
import { getEnfantByIdApi } from '../api/enfantApi';
import { useAuth } from '../context/AuthProvider';
import { useTranslation } from "react-i18next";
import { DrawerActions } from '@react-navigation/native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Gift = {
  id: string;
  name: string;
  price: number;
  received: boolean;
};

type Props = NativeStackScreenProps<RootStackParamList, 'Getgift'>;

export default function Getgift({ navigation }: Props) {
  const { user, setUser } = useAuth();
  const token = user?.token;
  const { t } = useTranslation();

  const [coins, setCoins] = useState(Number(user?.score ?? 0));
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [loadingGiftId, setLoadingGiftId] = useState<string | null>(null);

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const loadChildScore = async () => {
    try {
      if (!user?.idenf || !token) return;

      const enfantData = await getEnfantByIdApi(Number(user.idenf), token);
      const dbScore = Number(enfantData?.score ?? 0);

      setCoins(dbScore);

      setUser((prev: any) => {
        if (!prev) return prev;

        return {
          ...prev,
          score: dbScore,
        };
      });
    } catch (error: any) {
      console.error('Error loading child score:', error);
    }
  };

  const fetchGifts = async () => {
    try {
      if (!user?.idenf) return;

      const data = await getGiftByIdChildApi(Number(user.idenf), token);

      const normalizedGifts: Gift[] = Array.isArray(data)
        ? data.map((gift: ApiGift | null) => ({
            id: String(gift?.id ?? ''),
            name: gift?.name ?? '',
            price: Number(gift?.score ?? 0),
            received: gift?.statusBar === 'completed',
          }))
        : [];

      setGifts(normalizedGifts);
    } catch (error: any) {
      console.error('Error fetching gifts:', error);
      Alert.alert(t("screens.Gift.Erreur"), error?.message || t("screens.Gift.loadGiftsError"));
    }
  };

  useEffect(() => {
    setCoins(Number(user?.score ?? 0));
  }, [user?.score]);

  useEffect(() => {
    loadChildScore();
    fetchGifts();
  }, [user?.idenf, token]);

  const receivedCount = useMemo(() => gifts.filter(g => g.received).length, [gifts]);

  const checkGift = async (giftId: string) => {
    const gift = gifts.find(g => g.id === giftId);

    if (!gift) {
      Alert.alert(t("screens.Gift.Erreur"), t("screens.Gift.giftNotFound"));
      return;
    }

    if (loadingGiftId) return;

    if (gift.received) {
      return;
    }

    if (coins < gift.price) {
      Alert.alert(t("screens.Gift.insufficientScoreTitle"), t("screens.Gift.insufficientScoreMessage"));
      return;
    }

    try {
      setLoadingGiftId(giftId);

      const response = await updateGiftApi(
        Number(giftId),
        {
          statusBar: 'completed',
        },
        token
      );

      const newScore = Number(response?.updatedChildScore ?? coins - gift.price);

      setCoins(newScore);

      setUser((prev: any) => {
        if (!prev) return prev;

        return {
          ...prev,
          score: newScore,
        };
      });

      setGifts(prev =>
        prev.map(g => (g.id === giftId ? { ...g, received: true } : g))
      );

      await loadChildScore();
      await fetchGifts();
    } catch (error: any) {
      console.error('Error updating gift:', error);
      Alert.alert(t("screens.Gift.Erreur"), error?.message || t("screens.Gift.validateGiftError"));
    } finally {
      setLoadingGiftId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
            source={require('../../assets/images/giftPicture.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.Gift.title")}</Text>

            <View style={styles.topBar}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t("screens.Gift.scoreLabel")}</Text>
                <Text style={styles.scoreValue}>{coins} {t("screens.Gift.coin")}</Text>
                <Text style={styles.scoreSub}>
                  {receivedCount}/{gifts.length} {t("screens.Gift.validatedGifts")}
                </Text>
              </View>

             
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {gifts.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyTitle}>{t("screens.Gift.noGiftsYet")}</Text>
                  <Text style={styles.emptyMessage}>{t("screens.Gift.noGiftsHint")}</Text>
                </View>
              ) : (
                gifts.map(gift => {
                const canCheckGift = coins >= gift.price && !gift.received;
                const isLoading = loadingGiftId === gift.id;

                return (
                  <View key={gift.id} style={styles.row}>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowTitle}>{gift.name}</Text>
                      <Text style={styles.rowDesc}>{t("screens.Gift.giftLabel")}</Text>

                      <View style={styles.metaLine}>
                        <Text style={styles.metaText}>
                          {t("screens.Gift.priceText")} <Text style={styles.metaStrong}>{gift.price}</Text> {t("screens.Gift.coin")}
                        </Text>

                        <View
                          style={[
                            styles.statusPill,
                            gift.received ? styles.statusDone : styles.statusTodo,
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              gift.received ? styles.statusTextDone : styles.statusTextTodo,
                            ]}
                          >
                            {gift.received ? t("screens.Gift.checked") : t("screens.Gift.available")}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={[
                        styles.checkButton,
                        gift.received ? styles.checkButtonDone : null,
                        !canCheckGift && !gift.received ? styles.checkButtonDisabled : null,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => checkGift(gift.id)}
                      disabled={gift.received || isLoading}
                    >
                      <Text
                        style={[
                          styles.checkButtonText,
                          gift.received ? styles.checkButtonTextDone : null,
                          !canCheckGift && !gift.received ? styles.checkButtonTextDisabled : null,
                        ]}
                      >
                        {isLoading
                          ? t("screens.Gift.loading")
                          : gift.received
                          ? t("screens.Gift.checked")
                          : t("screens.Gift.checkGift")}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })
              )}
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
    marginTop: 28,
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
    paddingBottom: 20,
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

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },

  scoreBox: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },

  scoreLabel: {
    color: '#6FA3D9',
    fontWeight: '800',
    fontSize: 12,
  },

  scoreValue: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 22,
    marginTop: 2,
  },

  scoreSub: {
    color: '#666',
    marginTop: 2,
    fontWeight: '600',
    fontSize: 12,
  },

  

  list: {
    flex: 1,
  },

  listContent: {
    paddingBottom: 18,
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 16,
  },

  emptyTitle: {
    color: '#EF7E56',
    fontWeight: '900',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
  },

  emptyMessage: {
    color: '#666',
    fontWeight: '600',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },

  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F1F1',
    alignItems: 'center',
  },

  rowContent: {
    flex: 1,
  },

  rowTitle: {
    color: '#222',
    fontWeight: '900',
    fontSize: 15,
    marginBottom: 2,
  },

  rowDesc: {
    color: '#666',
    fontWeight: '600',
    fontSize: 13,
    marginBottom: 8,
  },

  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  metaText: {
    color: '#333',
    fontWeight: '700',
    fontSize: 12,
  },

  metaStrong: {
    color: '#E04381',
    fontWeight: '900',
  },

  statusPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },

  statusTodo: {
    backgroundColor: '#F3F4F6',
  },

  statusDone: {
    backgroundColor: '#ECE378',
  },

  statusText: {
    fontWeight: '900',
    fontSize: 12,
  },

  statusTextTodo: {
    color: '#6FA3D9',
  },

  statusTextDone: {
    color: '#E04381',
  },

  checkButton: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minWidth: 92,
  },

  checkButtonDisabled: {
    borderColor: '#F1F1F1',
  },

  checkButtonDone: {
    backgroundColor: '#E04381',
    borderColor: '#E04381',
  },

  checkButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
  },

  checkButtonTextDisabled: {
    color: '#999',
  },

  checkButtonTextDone: {
    color: '#FFFFFF',
  },
});