import React, { useState } from 'react';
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
import { loginEnfantApi } from '../api/enfantApi';
import { useAuth } from '../context/AuthProvider';
import { bootstrapChildDeviceServices } from '../../src/services/childDeviceBootstrap';
import { useTranslation } from "react-i18next";


const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'signin'>;

export default function Signin({ navigation }: Props) {
  const [email, setEmail] = useState('');
  const [motpasse, setMotpasse] = useState('');
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { t } = useTranslation();

  const { login } = useAuth();

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const handleSignin = async () => {
    if (!email.trim() || !motpasse.trim()) {
      Alert.alert(t("screens.signin.Erreur"), t("screens.signin.checkMesssage"));
      return;
    }

    try {
      setIsSubmitting(true);

      const deviceIp = await bootstrapChildDeviceServices();

      const data = await loginEnfantApi({
        email: email.trim(),
        motpasse: motpasse.trim(),
        ip: deviceIp || undefined,
      });

      await login(
        data?.idenf ?? data?.id ?? 0,
        data?.nom ?? '',
        data?.prenom ?? '',
        data?.email ?? '',
        data?.image ?? '',
        data?.motpasse ?? '',
        data?.ip ?? deviceIp ?? '',
        data?.uniqueCode ?? '',
        data?.idp ?? 0,
        data?.token ?? ''
      );
    } catch (error: any) {
      Alert.alert(t("screens.signin.Erreur"), error?.message || t("screens.signin.messageErreurTwo"));
    } finally {
      setIsSubmitting(false);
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
            source={require('../../assets/images/signinPicture.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.signin.title")}</Text>

            <TextInput
              style={styles.input}
              placeholder={t("screens.signin.emailZone")}
              placeholderTextColor="#888"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TextInput
              style={styles.input}
              placeholder={t("screens.signin.motpasseZone")}
              placeholderTextColor="#888"
              value={motpasse}
              onChangeText={setMotpasse}
              secureTextEntry
            />

            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.85}
              onPress={handleSignin}
              disabled={isSubmitting}
            >
              <Text style={styles.primaryButtonText}>
                 {isSubmitting ?  t("screens.signin.ButtonConnexionTwo"):t("screens.signin.ButtonConnexion") }
              </Text>
            </TouchableOpacity>

            <TouchableOpacity activeOpacity={0.7} onPress={() => navigation.navigate("ForgotPassword")}>
              <Text style={styles.forgotText}>{t("screens.signin.forgetPassword")}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPressIn={handlePrimaryPressIn}
              onPressOut={handlePrimaryPressOut}
              onPress={() => navigation.navigate('singup')}
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryButtonText}>{t("screens.signin.ButtonNewAccount")}</Text>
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
    marginTop: 50,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.9, 550),
    height: 550,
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

  forgotText: {
    textAlign: 'center',
    marginVertical: 15,
    fontWeight: '600',
    color: '#6FA3D9',
  },

  secondaryButton: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: 'center',
  },

  secondaryButtonText: {
    color: '#E04381',
    fontWeight: 'bold',
    fontSize: 16,
  },
});