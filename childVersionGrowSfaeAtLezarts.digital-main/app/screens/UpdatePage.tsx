import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Image,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { getEnfantByIdApi, updateEnfantApi } from '../api/enfantApi';
import { useAuth } from '../context/AuthProvider';
import { launchImageLibrary } from 'react-native-image-picker';
import { API_BASE_URL } from '../api/apiConfig';
import { useTranslation } from "react-i18next";
import { DrawerActions } from '@react-navigation/native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'UpdatePage'>;

export default function UpdatePage({ navigation }: Props) {
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [motpasse, setMotpasse] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const { t } = useTranslation();

  const { user, login, isLoading } = useAuth();

  useEffect(() => {
    if (!user) return;

    setNom(user.nom || '');
    setPrenom(user.prenom || '');
    setEmail(user.email || '');
    setMotpasse('');
    setImage(user.image || null);

    const loadEnfant = async () => {
      try {
        if (!user?.idenf || !user?.token) return;

        const enfant = await getEnfantByIdApi(user.idenf, user.token);

        setNom(enfant?.nom ?? user.nom ?? '');
        setPrenom(enfant?.prenom ?? user.prenom ?? '');
        setEmail(enfant?.email ?? user.email ?? '');
        setImage(enfant?.image ?? user.image ?? null);

        setMotpasse('');
      } catch (error: any) {
        console.log('Erreur chargement enfant :', error?.message || error);
      }
    };

    loadEnfant();
  }, [user]);

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const handlePickImage = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
        quality: 0.8,
        selectionLimit: 1,
      });

      if (result.didCancel) return;

      if (result.errorCode) {
        Alert.alert(t("screens.Update.Erreur"), result.errorMessage || t("screens.Update.pickImageError"));
        return;
      }

      const asset = result.assets?.[0];

      if (!asset?.base64 || !asset?.type) {
        Alert.alert(t("screens.Update.Erreur"), t("screens.Update.invalidImage"));
        return;
      }

      const base64Image = `data:${asset.type};base64,${asset.base64}`;
      setImage(base64Image);
    } catch (error: any) {
      Alert.alert(t("screens.Update.Erreur"), error?.message || t("screens.Update.pickImageError"));
    }
  };

  const resolveImageSource = () => {
    if (!image || image.trim() === '') {
      return require('../../assets/images/ProfilePicture.png');
    }

    if (image.startsWith('data:image/')) {
      return { uri: image };
    }

    if (image.startsWith('http://') || image.startsWith('https://')) {
      return { uri: image };
    }

    return { uri: `${API_BASE_URL}/uploads/${image}` };
  };

  const handleUpdate = async () => {
    try {
      if (isLoading) {
        return;
      }

      if (!user || !user.idenf || !user.token) {
        Alert.alert(t("screens.Update.Erreur"), t("screens.Update.userNotConnected"));
        return;
      }

      const payload: any = {
        nom,
        prenom,
        email,
        ip: user.ip || 'unknown',
        idp: user.idp ?? null,
        uniqueCode: user.uniqueCode || '',
      };

      if (image && image.startsWith('data:image/')) {
        payload.image = image;
      }

      if (motpasse.trim() !== '') {
        payload.motpasse = motpasse;
      }

      const updatedEnfant = await updateEnfantApi(user.idenf, payload, user.token);

      await login(
        updatedEnfant?.idenf || user.idenf,
        updatedEnfant?.nom || nom,
        updatedEnfant?.prenom || prenom,
        updatedEnfant?.email || email,
        updatedEnfant?.image || image || user.image || '',
        '',
        updatedEnfant?.ip || user.ip || 'unknown',
        updatedEnfant?.uniqueCode || user.uniqueCode || '',
        updatedEnfant?.idp ?? user.idp ?? 0,
        user.token
      );

      Alert.alert(t("screens.Update.successTitle"), t("screens.Update.successMessage"));
      navigation.navigate('TodoList');
    } catch (error: any) {
      Alert.alert(t("screens.Update.Erreur"), error.message || t("screens.Update.updateError"));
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
            source={require('../../assets/images/updatePage.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.Update.title")}</Text>

            <TouchableOpacity style={styles.ProfilePicture} onPress={handlePickImage} activeOpacity={0.8}>
              <Image
                source={resolveImageSource()}
                style={styles.profileImage}
              />
            </TouchableOpacity>

            <TextInput
              style={styles.input}
              placeholder={t("screens.Update.nom")}
              placeholderTextColor="#888"
              value={nom}
              onChangeText={setNom}
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.Update.prenom")}
              placeholderTextColor="#888"
              value={prenom}
              onChangeText={setPrenom}
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.Update.email")}
              placeholderTextColor="#888"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.Update.motpasse")}
              placeholderTextColor="#888"
              value={motpasse}
              onChangeText={setMotpasse}
              secureTextEntry
            />

            <TouchableOpacity
              style={[
                styles.primaryButton,
                { transform: [{ scale: primaryButtonScale }] },
              ]}
              onPressIn={handlePrimaryPressIn}
              onPressOut={handlePrimaryPressOut}
              onPress={handleUpdate}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>{t("screens.Update.updateButton")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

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

  ProfilePicture: {
    width: screenWidth * 0.9,
    height: 90,
    marginBottom: 70,
    alignItems: 'center',
    justifyContent: 'center',
  },

  profileImage: {
    width: 90,
    height: 90,
    borderRadius: 45,
    resizeMode: 'cover',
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
    marginTop: 10,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.9, 380),
    height: 380,
    resizeMode: 'contain',
  },

cardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: -70,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    paddingBottom: 100,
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
    marginBottom: 20,
    color: '#EF7E56',
  },

  input: {
    backgroundColor: '#F3F4F6',
    borderRadius: 15,
    paddingVertical: 14,
    paddingHorizontal: 15,
    fontSize: 16,
    marginBottom: 15,
    color: '#000',
  },

  primaryButton: {
    backgroundColor: '#ECE378',
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: 'center',
    marginTop: 5,
  },

  primaryButtonText: {
    color: '#E04381',
    fontWeight: 'bold',
    fontSize: 16,
  },
});