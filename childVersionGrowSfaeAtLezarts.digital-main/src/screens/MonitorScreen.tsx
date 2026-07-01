import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScreenMonitor } from '../components/ScreenMonitor';

const CONSENT_KEY = 'safeguard_consent';

export function MonitorScreen(): React.JSX.Element {
  const [consentGranted, setConsentGranted] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [showReview, setShowReview] = useState(false);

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
    setShowReview(false);
  }, []);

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
        <View style={styles.consentCard}>
          <View style={styles.consentIconWrap}>
            <Text style={styles.consentIcon}>🛡️</Text>
          </View>
          <Text style={styles.title}>SafeGuard Monitor</Text>
          {showReview ? (
            <>
              <Text style={styles.reviewTitle}>Review consent</Text>
              <Text style={styles.body}>
                This feature captures screen content to detect risky behavior and may
                show educational missions. Monitoring only runs while you enable it on
                this screen.
              </Text>
              <View style={styles.actions}>
                <Pressable
                  style={[styles.button, styles.secondaryButton]}
                  onPress={() => setShowReview(false)}
                >
                  <Text style={styles.secondaryButtonText}>Not now</Text>
                </Pressable>
                <Pressable style={styles.button} onPress={() => void grantConsent()}>
                  <Text style={styles.buttonText}>I agree</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.body}>
                Parental AI monitoring requires your consent before it can start.
              </Text>
              <Pressable
                style={styles.buttonFull}
                onPress={() => setShowReview(true)}
              >
                <Text style={styles.buttonText}>Review & enable</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScreenMonitor consentGranted={consentGranted} intervalMs={20000} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#FAFAFA',
  },
  consentCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#EEEEEE',
    alignItems: 'center',
  },
  consentIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FCE3D8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  consentIcon: { fontSize: 32 },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#EF7E56',
    marginBottom: 12,
    textAlign: 'center',
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  button: {
    backgroundColor: '#EF7E56',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
  },
  buttonFull: {
    backgroundColor: '#EF7E56',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 14,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#EF7E56',
  },
  buttonText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  secondaryButtonText: {
    color: '#EF7E56',
    fontWeight: '800',
    fontSize: 16,
  },
});
