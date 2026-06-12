import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NsfwDebugPanel } from '../components/NsfwDebugPanel';
import { ScreenMonitor } from '../components/ScreenMonitor';

const CONSENT_KEY = 'safeguard_consent';

export function MonitorScreen(): React.JSX.Element {
  const [consentGranted, setConsentGranted] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CONSENT_KEY)
      .then((value) => {
        setConsentGranted(value === 'true');
      })
      .finally(() => setConsentChecked(true));
  }, []);

  const grantConsent = useCallback(async () => {
    await AsyncStorage.setItem(CONSENT_KEY, 'true');
    setConsentGranted(true);
  }, []);

  const showConsentDialog = useCallback(() => {
    Alert.alert(
      'SafeGuard Monitoring',
      'This feature captures screen content to detect risky behavior and may show educational missions. Monitoring only runs while you enable it on this screen.\n\nDo you agree to use SafeGuard monitoring?',
      [
        { text: 'Not now', style: 'cancel' },
        { text: 'I agree', onPress: () => void grantConsent() },
      ],
    );
  }, [grantConsent]);

  if (!consentChecked) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#EF7E56" />
      </View>
    );
  }

  if (!consentGranted) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>SafeGuard Monitor</Text>
        <Text style={styles.body}>
          Parental AI monitoring requires your consent before it can start.
        </Text>
        <Pressable style={styles.button} onPress={showConsentDialog}>
          <Text style={styles.buttonText}>Review & enable</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenMonitor consentGranted={consentGranted} intervalMs={60000} />
      {__DEV__ ? <NsfwDebugPanel /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#EF7E56',
    marginBottom: 12,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: '#444',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#EF7E56',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
});
