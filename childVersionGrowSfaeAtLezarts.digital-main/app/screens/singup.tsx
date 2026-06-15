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
import { createEnfantApi, loginEnfantApi } from '../api/enfantApi';
import { bootstrapChildDeviceServices } from '../../src/services/childDeviceBootstrap';
import { useAuth } from '../context/AuthProvider';
import { launchImageLibrary } from 'react-native-image-picker';
import { useTranslation } from "react-i18next";

const { width: screenWidth } = Dimensions.get('window');
type Props = NativeStackScreenProps<RootStackParamList, 'singup'>;

export default function Singup({ navigation }: Props) {
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [motpasse, setMotpasse] = useState('');
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [ip, setIp] = useState('unknown');
  const { t } = useTranslation();

  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [selectedImageBase64, setSelectedImageBase64] = useState<string | null>(null);

  const { login } = useAuth();

  useEffect(() => {
    const fetchIP = async () => {
      try {
        const ipAddress = await bootstrapChildDeviceServices();
        setIp(ipAddress || 'unknown');
      } catch (error) {
        console.error("Erreur lors de la récupération de l'IP :", error);
        setIp('unknown');
      }
    };

    fetchIP();
  }, []);

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const profileImageSource = require('../../assets/images/ProfilePicture.png');

  const handlePickImage = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: true,
        selectionLimit: 1,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        Alert.alert(
          t("screens.singup.Erreur"),
          result.errorMessage || t("screens.singup.imageError")
        );
        return;
      }

      const asset = result.assets?.[0];

      if (!asset) {
        Alert.alert(t("screens.singup.Erreur"), t("screens.singup.noImageSelected"));
        return;
      }

      if (asset.uri) {
        setSelectedImageUri(asset.uri);
      }

      if (asset.base64 && asset.type) {
        setSelectedImageBase64(`data:${asset.type};base64,${asset.base64}`);
      } else if (asset.base64) {
        setSelectedImageBase64(`data:image/jpeg;base64,${asset.base64}`);
      } else {
        setSelectedImageBase64(null);
      }
    } catch (error: any) {
      Alert.alert(
        t("screens.singup.Erreur"),
        error.message || t("screens.singup.imageError")
      );
    }
  };

  const handleSignup = async () => {
    try {
      const trimmedNom = nom.trim();
      const trimmedPrenom = prenom.trim();
      const trimmedEmail = email.trim();
      const trimmedMotpasse = motpasse.trim();

      await createEnfantApi({
        nom: trimmedNom,
        prenom: trimmedPrenom,
        email: trimmedEmail,
        motpasse: trimmedMotpasse,
        ip,
        idp: null,
        image: selectedImageBase64,
      });

      // important fix: get real token after signup
      const loggedUser = await loginEnfantApi({
        email: trimmedEmail,
        motpasse: trimmedMotpasse,
      });

      await login(
        loggedUser.idenf,
        loggedUser.nom,
        loggedUser.prenom,
        loggedUser.email || '',
        loggedUser.image || '',
        loggedUser.motpasse || '',
        loggedUser.ip || 'unknown',
        loggedUser.uniqueCode || '',
        loggedUser.idp || 0,
        loggedUser.token || ''
      );
    } catch (error: any) {
      Alert.alert(
        t("screens.singup.Erreur"),
        error.message || t("screens.singup.createAccountError")
      );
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

        <View style={styles.imageWrapper}>
          <Image
            source={require('../../assets/images/picturesingup.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.singup.title")}</Text>

            <View style={styles.ProfilePicture}>
              <TouchableOpacity onPress={handlePickImage} activeOpacity={0.8}>
                <Image
                  source={selectedImageUri ? { uri: selectedImageUri } : profileImageSource}
                  style={styles.profileImage}
                />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder={t("screens.singup.nom")}
              placeholderTextColor="#888"
              value={nom}
              onChangeText={setNom}
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.singup.prenom")}
              placeholderTextColor="#888"
              value={prenom}
              onChangeText={setPrenom}
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.singup.email")}
              placeholderTextColor="#888"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.singup.motpasse")}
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
              onPress={handleSignup}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryButtonText}>
                {t("screens.singup.buttonSignup")}
              </Text>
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

  lineLeft: {
    position: 'absolute',
    top: -120,
    left: 0,
    width: screenWidth * 0.6,
    resizeMode: 'contain',
    zIndex: -1,
  },

  ProfilePicture: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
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
    marginTop: -40,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.9, 400),
    height: 400,
    resizeMode: 'contain',
  },

  cardWrapper: {
    justifyContent: 'flex-end',
    marginBottom: -30,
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