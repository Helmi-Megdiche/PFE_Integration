import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { ApiHttpError } from '../services/apiClient';
import {
  abandonMission,
  completeMission,
  type MissionCompletionPayload,
} from '../services/missionsApi';
import { resolveGameComponent } from './missions/gameRegistry';
import {
  clearMissionEngaged,
  markMissionEngaged,
} from '../missions/activeMissionEngagement';
import {
  beginMissionCaptureSession,
  forceEndMissionCaptureSession,
  isMissionCapturePaused,
} from '../utils/missionCaptureSession';

type Props = NativeStackScreenProps<RootStackParamList, 'MissionScreen'>;

/** Turn a raw API error into a short, child-friendly sentence (no JSON / status codes). */
function describeCompletionError(err: unknown): string {
  if (err instanceof ApiHttpError) {
    if (err.body) {
      try {
        const parsed = JSON.parse(err.body) as { error?: string; message?: string };
        if (parsed?.error) {
          return parsed.error;
        }
        if (parsed?.message) {
          return parsed.message;
        }
      } catch {
        // body was not JSON — fall through to a generic message
      }
    }
    return `Something went wrong (code ${err.status}).`;
  }
  return err instanceof Error ? err.message : String(err);
}

export function MissionScreen({ navigation, route }: Props): React.JSX.Element {
  const { missionId, title, description, points, missionType, metadata } = route.params;
  const settledRef = useRef(false); // completed OR abandoned — no further actions
  const [submitting, setSubmitting] = useState(false);

  const GameComponent = resolveGameComponent(missionType, metadata);

  useEffect(() => {
    navigation.getParent()?.setOptions({ tabBarStyle: { display: 'none' } });
    return () => {
      navigation.getParent()?.setOptions({ tabBarStyle: undefined });
    };
  }, [navigation]);

  useEffect(() => {
    markMissionEngaged(missionId);
    if (!isMissionCapturePaused()) {
      beginMissionCaptureSession();
    }
    return () => {
      clearMissionEngaged(missionId);
      forceEndMissionCaptureSession();
    };
  }, [missionId]);

  // Disable hardware back; child must finish or explicitly quit.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const handleAbandon = useCallback(async () => {
    if (settledRef.current) {
      return;
    }
    settledRef.current = true;
    try {
      const res = await abandonMission(missionId);
      Alert.alert('Mission escaped', `Penalty: -${res.penalty} points. Total: ${res.totalPoints}`);
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : String(err));
    } finally {
      forceEndMissionCaptureSession();
      navigation.goBack();
    }
  }, [missionId, navigation]);

  // Escape penalty only when the app leaves the foreground (not brief "inactive" on Android).
  useEffect(() => {
    const appStateRef = { current: AppState.currentState };
    const mountedAt = Date.now();
    const sub = AppState.addEventListener('change', (next) => {
      const leftForeground =
        appStateRef.current === 'active' && next === 'background';
      const graceMs = 3_000;
      if (leftForeground && Date.now() - mountedAt > graceMs && !settledRef.current) {
        void handleAbandon();
      }
      appStateRef.current = next;
    });
    return () => sub.remove();
  }, [handleAbandon]);

  const confirmQuit = () => {
    Alert.alert(
      'Leave mission?',
      'If you leave now, you will lose 10 points.',
      [
        { text: 'Keep playing', style: 'cancel' },
        { text: 'Leave (-10)', style: 'destructive', onPress: () => void handleAbandon() },
      ],
    );
  };

  const submitCompletion = useCallback(
    async (payload: MissionCompletionPayload) => {
      if (settledRef.current || submitting) {
        return;
      }
      setSubmitting(true);
      try {
        const res = await completeMission(missionId, payload);
        settledRef.current = true;
        const awarded = res.points ?? res.pointsAwarded ?? 0;
        const message =
          res.status === 'pending_approval'
            ? res.message ?? 'Waiting for parent approval'
            : `+${awarded} points! Total: ${res.totalPoints}`;
        Alert.alert('Mission', message, [
          {
            text: 'OK',
            onPress: () => {
              forceEndMissionCaptureSession();
              navigation.goBack();
            },
          },
        ]);
      } catch (err) {
        setSubmitting(false);
        if (err instanceof ApiHttpError && err.status === 409) {
          settledRef.current = true;
          Alert.alert(
            'Mission already finished',
            'This mission was already completed. You can close this screen.',
            [
              {
                text: 'OK',
                onPress: () => {
                  forceEndMissionCaptureSession();
                  navigation.goBack();
                },
              },
            ],
          );
          return;
        }
        // A 400 means the attempt was not accepted (e.g. quiz answers wrong).
        // Show an encouraging message and let the child try the mission again
        // instead of dumping the raw HTTP/JSON error.
        if (err instanceof ApiHttpError && err.status === 400) {
          const reason = describeCompletionError(err);
          const notPassed = /not\s*passed|incorrect|wrong/i.test(`${reason} ${err.body ?? ''}`);
          Alert.alert(
            notPassed ? 'Almost there!' : 'Could not submit',
            notPassed
              ? 'You did not pass this time, so no points were awarded. You can try the mission again.'
              : reason,
            [
              {
                text: notPassed ? 'Try again' : 'OK',
                onPress: () => {
                  forceEndMissionCaptureSession();
                  navigation.goBack();
                },
              },
            ],
          );
          return;
        }
        Alert.alert('Error', describeCompletionError(err));
      }
    },
    [missionId, navigation, submitting],
  );

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={false}
        bounces={false}>
        <View style={styles.header}>
          <View style={styles.badgePill}>
            <View style={styles.badgeDot} />
            <Text style={styles.badge}>ACTIVE MISSION</Text>
          </View>
          <Pressable
            onPress={confirmQuit}
            hitSlop={12}
            style={({ pressed }) => [styles.quitPill, pressed && styles.pressed]}>
            <Text style={styles.quit}>Quit</Text>
          </Pressable>
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.desc}>{description}</Text>
        <View style={styles.metaPill}>
          <Text style={styles.meta}>
            {points} points · {missionType}
          </Text>
        </View>

        <View style={styles.gameArea}>
          {GameComponent ? (
            <GameComponent
              metadata={metadata}
              points={points}
              age={null}
              onComplete={(payload) => void submitCompletion(payload)}
              onQuit={confirmQuit}
            />
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                submitting && styles.primaryBtnDisabled,
                pressed && styles.pressed,
              ]}
              disabled={submitting}
              onPress={() => void submitCompletion({ confirmed: true })}>
              <Text style={styles.primaryBtnText}>Mark as done</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.warningCard}>
          <Text style={styles.warning}>
            Leaving the app or quitting applies a -10 point escape penalty.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 20, paddingTop: 44, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(251,191,36,0.14)',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 20,
  },
  badgeDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FBBF24' },
  badge: { color: '#FBBF24', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  quitPill: {
    backgroundColor: 'rgba(248,113,113,0.14)',
    paddingVertical: 5,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  quit: { color: '#F87171', fontWeight: '800', fontSize: 13 },
  title: { color: '#fff', fontSize: 25, fontWeight: '800', marginTop: 16 },
  desc: { color: '#CBD5E1', fontSize: 15, marginTop: 10, lineHeight: 22 },
  metaPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(239,126,86,0.15)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginTop: 14,
  },
  meta: { color: '#F6A07A', fontSize: 13, fontWeight: '700' },
  gameArea: { marginTop: 28, alignItems: 'center' },
  warningCard: {
    marginTop: 28,
    backgroundColor: 'rgba(248,113,113,0.10)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  warning: { color: '#F87171', fontSize: 13, lineHeight: 20, textAlign: 'center' },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: '#EF7E56',
    paddingVertical: 16,
    paddingHorizontal: 44,
    borderRadius: 14,
    alignItems: 'center',
    alignSelf: 'stretch',
    shadowColor: '#EF7E56',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
});
