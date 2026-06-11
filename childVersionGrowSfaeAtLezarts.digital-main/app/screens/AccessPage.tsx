import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Image,
  NativeModules,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Props = NativeStackScreenProps<RootStackParamList, 'Access'>;

export default function AccessPage({ navigation }: Props) {
  const nativeAndroidActivity = () => {
    if (NativeModules.LoaderModule?.launchARSession) {
      NativeModules.LoaderModule.launchARSession();
    } else {
      console.warn('Native module not found: launchARSession');
    }
  };

  const openMainActivity3 = () => {
    if (NativeModules.LoaderModule?.openMainActivity3) {
      NativeModules.LoaderModule.openMainActivity3();
    } else {
      console.warn('Native module not found: openMainActivity3');
    }
  };

  const openMainActivity4 = () => {
    if (NativeModules.LoaderModule?.openMainActivity4) {
      NativeModules.LoaderModule.openMainActivity4();
    } else {
      console.warn('Native module not found: openMainActivity4');
    }
  };

  const openMainActivity5 = () => {
    if (NativeModules.LoaderModule?.openMainActivity5) {
      NativeModules.LoaderModule.openMainActivity5();
    } else {
      console.warn('Native module not found: openMainActivity5');
    }
  };

  const openMainActivity6 = () => {
    if (NativeModules.LoaderModule?.openMainActivity6) {
      NativeModules.LoaderModule.openMainActivity6();
    } else {
      console.warn('Native module not found: openMainActivity6');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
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

        <View style={styles.imageWrapper}>
          <Image
            source={require('../../assets/images/ParametrePicture.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <View style={styles.buttonContainer}>
              <TouchableOpacity
                style={styles.accessButton}
                activeOpacity={0.85}
                onPress={nativeAndroidActivity}
              >
                <Text style={styles.accessButtonText}>timeMangment</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.accessButton, styles.secondButton]}
                activeOpacity={0.85}
                onPress={openMainActivity3}
              >
                <Text style={styles.accessButtonText}>App3</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.accessButton, styles.secondButton]}
                activeOpacity={0.85}
                onPress={openMainActivity4}
              >
                <Text style={styles.accessButtonText}>App4</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.accessButton, styles.secondButton]}
                activeOpacity={0.85}
                onPress={openMainActivity5}
              >
                <Text style={styles.accessButtonText}>App5</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.accessButton, styles.secondButton]}
                activeOpacity={0.85}
                onPress={openMainActivity6}
              >
                <Text style={styles.accessButtonText}>App6</Text>
              </TouchableOpacity>
            </View>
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
    marginTop: -60,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.75, 420),
    height: 420,
    resizeMode: 'contain',
  },

  cardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: -30,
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
    justifyContent: 'center',
  },

  buttonContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  accessButton: {
    width: '100%',
    backgroundColor: '#ECE378',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  secondButton: {
    marginTop: 14,
  },

  accessButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 13,
  },
});