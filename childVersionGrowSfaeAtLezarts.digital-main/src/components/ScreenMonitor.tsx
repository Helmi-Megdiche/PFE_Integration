import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useScreenshotCapture } from '../hooks/useScreenshotCapture';
import getScreenCaptureModule from '../native/ScreenCapture';
import { hasOverlayPermission, requestOverlayPermission } from '../native/overlayPermission';
import { scLog, scWarn } from '../utils/screenCaptureLogger';
import { getMonitoringIntent, setMonitoringIntent } from '../utils/monitoringIntent';
import { setMonitoringActive } from '../state/monitoringState';
import { ensureEnforcementMissionReady } from '../missions/prefetchEnforcementMission';
import type { CaptureCycleResult } from '../types/screenMonitor';

export interface ScreenMonitorProps {
  intervalMs?: number;
  consentGranted: boolean;
}

export function ScreenMonitor({
  intervalMs = 20_000,
  consentGranted,
}: ScreenMonitorProps) {
  const [enabled, setEnabled] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [showUsagePrompt, setShowUsagePrompt] = useState(false);
  const [showOverlayPrompt, setShowOverlayPrompt] = useState(false);
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [lastResult, setLastResult] = useState<CaptureCycleResult | null>(null);

  const onCycleComplete = useCallback((result: CaptureCycleResult) => {
    setLastResult(result);
  }, []);

  const {
    isMonitoring,
    isPaused,
    permissionGranted,
    usageAccessGranted,
    lastForegroundApp,
    dynamicIntervalMs,
    appCategory,
    avgRiskScore,
    lastError,
    lastCaptureAt,
    requestPermission,
    refreshUsageAccess,
    openUsageAccessSettings,
    startMonitoring,
    stopMonitoring,
  } = useScreenshotCapture({ intervalMs, onCycleComplete });

  useEffect(() => {
    setMonitoringActive(isMonitoring);
    return () => {
      setMonitoringActive(false);
    };
  }, [isMonitoring]);

  // Pre-generate a real interest-based mission while SafeGuard is foregrounded so the
  // first risky detection shows a varied mission overlay instead of the generic block.
  useEffect(() => {
    if (isMonitoring && Platform.OS === 'android') {
      void ensureEnforcementMissionReady();
    }
  }, [isMonitoring]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      void refreshUsageAccess();
    }
  }, [refreshUsageAccess]);

  const refreshOverlayAccess = useCallback(async () => {
    const ok = await hasOverlayPermission();
    setOverlayGranted(ok);
    if (ok) {
      setShowOverlayPrompt(false);
    }
    return ok;
  }, []);

  useEffect(() => {
    if (Platform.OS === 'android') {
      void refreshOverlayAccess();
    }
  }, [refreshOverlayAccess]);

  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshOverlayAccess();
      }
    });
    return () => sub.remove();
  }, [refreshOverlayAccess]);

  /** Resume monitoring after MediaProjection consent reloads the React Activity. */
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }

    let cancelled = false;

    (async () => {
      const wantsMonitoring = await getMonitoringIntent();
      if (!wantsMonitoring || cancelled) {
        return;
      }

      const nativeGranted = await getScreenCaptureModule().isPermissionGranted();
      if (!nativeGranted || cancelled) {
        return;
      }

      scLog('Auto-resuming monitoring after permission grant / app reload');
      const started = await startMonitoring();
      if (!cancelled) {
        setEnabled(started);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [startMonitoring]);

  const handleToggle = useCallback(
    async (value: boolean) => {
      if (isBusy) {
        scWarn('Toggle ignored — busy');
        return;
      }
      scLog('Toggle', { value, permissionGranted, usageAccessGranted });
      setIsBusy(true);
      try {
        await setMonitoringIntent(value);
        if (value) {
          const usageOk = await refreshUsageAccess();
          if (!usageOk) {
            setShowUsagePrompt(true);
          }
          const overlayOk = await refreshOverlayAccess();
          if (!overlayOk) {
            setShowOverlayPrompt(true);
          }
          const started = await startMonitoring();
          scLog('Toggle ON result', { started });
          setEnabled(started);
          if (started && !usageOk) {
            void refreshUsageAccess();
          }
        } else {
          await stopMonitoring();
          await setMonitoringIntent(false);
          scLog('Toggle OFF done');
          setEnabled(false);
        }
      } finally {
        setIsBusy(false);
      }
    },
    [
      isBusy,
      permissionGranted,
      usageAccessGranted,
      refreshUsageAccess,
      refreshOverlayAccess,
      openUsageAccessSettings,
      startMonitoring,
      stopMonitoring,
    ],
  );

  if (Platform.OS !== 'android') {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Screen monitoring</Text>
        <Text style={styles.muted}>Android only.</Text>
      </View>
    );
  }

  if (!consentGranted) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Screen monitoring</Text>
        <Text style={styles.warning}>
          Parental consent (GDPR) is required before enabling monitoring.
        </Text>
      </View>
    );
  }

  const allPermissionsReady = usageAccessGranted && overlayGranted;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      <View style={styles.headerCard}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerIconWrap}>
            <Text style={styles.headerIcon}>🛡️</Text>
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>Screen monitoring</Text>
            <View
              style={[
                styles.statusChip,
                isMonitoring ? styles.statusChipOn : styles.statusChipOff,
              ]}>
              <View
                style={[
                  styles.statusDot,
                  isMonitoring ? styles.statusDotOn : styles.statusDotOff,
                ]}
              />
              <Text
                style={[
                  styles.statusChipText,
                  isMonitoring ? styles.statusChipTextOn : styles.statusChipTextOff,
                ]}>
                {isMonitoring ? (isPaused ? 'Paused' : 'Active') : 'Off'}
              </Text>
            </View>
          </View>
        </View>
        <Text style={styles.subtitle}>
          On-device OCR and vision. Captures on app switch; periodic interval adapts to risk and
          app type (browsers up to every 30s, games app-switch only). Nothing is uploaded as raw
          screenshots.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowTextWrap}>
            <Text style={styles.label}>Monitoring active</Text>
            <Text style={styles.helper}>
              {enabled ? 'Protection is running' : 'Turn on to start protection'}
            </Text>
          </View>
          <Switch
            value={enabled}
            onValueChange={handleToggle}
            disabled={isBusy}
            trackColor={{ false: '#E5E7EB', true: '#F7C2AC' }}
            thumbColor={enabled ? '#EF7E56' : '#FAFAFA'}
            ios_backgroundColor="#E5E7EB"
            accessibilityLabel="Enable or disable monitoring"
          />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHeading}>Permissions</Text>

        <View style={styles.permRow}>
          <Text style={styles.permLabel}>Usage access</Text>
          <View style={styles.permRight}>
            <View
              style={[styles.pill, usageAccessGranted ? styles.pillOk : styles.pillOff]}>
              <Text
                style={[
                  styles.pillText,
                  usageAccessGranted ? styles.pillTextOk : styles.pillTextOff,
                ]}>
                {usageAccessGranted ? 'Granted' : 'Not granted'}
              </Text>
            </View>
            {!usageAccessGranted && (
              <Pressable
                onPress={() => setShowUsagePrompt(true)}
                accessibilityRole="button"
                hitSlop={8}>
                <Text style={styles.link}>Enable</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={styles.permDivider} />

        <View style={styles.permRow}>
          <Text style={styles.permLabel}>Display over apps</Text>
          <View style={styles.permRight}>
            <View style={[styles.pill, overlayGranted ? styles.pillOk : styles.pillOff]}>
              <Text
                style={[
                  styles.pillText,
                  overlayGranted ? styles.pillTextOk : styles.pillTextOff,
                ]}>
                {overlayGranted ? 'Granted' : 'Not granted'}
              </Text>
            </View>
            {!overlayGranted && (
              <Pressable
                onPress={() => setShowOverlayPrompt(true)}
                accessibilityRole="button"
                hitSlop={8}>
                <Text style={styles.link}>Enable</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {showOverlayPrompt && !overlayGranted && (
        <View style={styles.promptCard}>
          <Text style={styles.promptTitle}>Display over other apps</Text>
          <Text style={styles.promptBody}>
            Allow this permission so missions appear on top of Chrome, Messenger, and other
            apps immediately after risky content is detected. Without it, missions only open when
            you return to SafeGuard.
          </Text>
          <View style={styles.promptActions}>
            <Pressable onPress={() => setShowOverlayPrompt(false)} accessibilityRole="button">
              <Text style={styles.promptLater}>Later</Text>
            </Pressable>
            <Pressable
              style={styles.promptButton}
              onPress={() => {
                setShowOverlayPrompt(false);
                void requestOverlayPermission();
              }}
              accessibilityRole="button">
              <Text style={styles.promptButtonText}>Open settings</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isMonitoring && !overlayGranted && (
        <View style={styles.warningCard}>
          <Text style={styles.warning}>
            Missions will not block other apps until &quot;Display over other apps&quot; is
            enabled.
          </Text>
        </View>
      )}

      {showUsagePrompt && !usageAccessGranted && (
        <View style={styles.promptCard}>
          <Text style={styles.promptTitle}>Usage access required</Text>
          <Text style={styles.promptBody}>
            To detect which app is on screen (Chrome, Instagram, etc.), enable Usage access
            for this app in system settings. Without it, app names may show as unknown.
          </Text>
          <View style={styles.promptActions}>
            <Pressable onPress={() => setShowUsagePrompt(false)} accessibilityRole="button">
              <Text style={styles.promptLater}>Later</Text>
            </Pressable>
            <Pressable
              style={styles.promptButton}
              onPress={() => {
                setShowUsagePrompt(false);
                void openUsageAccessSettings();
              }}
              accessibilityRole="button">
              <Text style={styles.promptButtonText}>Open settings</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isBusy && (
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color="#EF7E56" />
          <Text style={styles.status}>Starting…</Text>
        </View>
      )}

      {isMonitoring && !isBusy && (
        <View style={styles.statusRow}>
          <ActivityIndicator size="small" color="#EF7E56" />
          <Text style={styles.status}>
            {dynamicIntervalMs > 0
              ? `Effective: every ${Math.round(dynamicIntervalMs / 1000)}s`
              : 'Periodic: off (app-switch only)'}
            {appCategory ? ` · ${appCategory}` : ''}
            {avgRiskScore != null ? ` · avg risk ${avgRiskScore}` : ''}
            {lastForegroundApp && lastForegroundApp !== 'unknown'
              ? ` · ${lastForegroundApp}`
              : ''}
            {isPaused ? ' (paused)' : ''}
          </Text>
        </View>
      )}

      {lastCaptureAt && (
        <Text style={styles.meta}>Last sync: {new Date(lastCaptureAt).toLocaleString()}</Text>
      )}

      {lastResult?.event && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Last event</Text>
          <View style={styles.eventRow}>
            <Text style={styles.eventKey}>App</Text>
            <Text style={styles.eventValue} numberOfLines={1}>
              {lastResult.event.appLabel ?? lastResult.event.appPackage}
            </Text>
          </View>
          <View style={styles.eventRow}>
            <Text style={styles.eventKey}>Package</Text>
            <Text style={styles.eventValue} numberOfLines={1}>
              {lastResult.event.appPackage}
            </Text>
          </View>
          <View style={styles.eventRow}>
            <Text style={styles.eventKey}>Risk</Text>
            <View
              style={[
                styles.riskPill,
                lastResult.event.riskFlag ? styles.riskPillOn : styles.riskPillOff,
              ]}>
              <Text
                style={[
                  styles.riskPillText,
                  lastResult.event.riskFlag
                    ? styles.riskPillTextOn
                    : styles.riskPillTextOff,
                ]}>
                {lastResult.event.riskFlag ? 'Risky' : 'Safe'} · {lastResult.event.category}
              </Text>
            </View>
          </View>
          <Text style={styles.preview} numberOfLines={3}>
            {lastResult.event.extractedTextPreview || '(no text detected)'}
          </Text>
        </View>
      )}

      {lastResult?.skippedReason && (
        <Text style={styles.muted}>Cycle skipped: {lastResult.skippedReason}</Text>
      )}

      {lastError && (
        <View style={styles.errorCard}>
          <Text style={styles.error}>{lastError}</Text>
        </View>
      )}

      <Pressable
        style={({ pressed }) => [
          styles.button,
          allPermissionsReady && styles.buttonSecondary,
          pressed && styles.buttonPressed,
        ]}
        onPress={() => void requestPermission()}
        disabled={isBusy}
        accessibilityRole="button">
        <Text
          style={[styles.buttonText, allPermissionsReady && styles.buttonTextSecondary]}>
          Request MediaProjection permission
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#FAFAFA' },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 32 },

  headerCard: {
    backgroundColor: '#FFF8F5',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#FBE0D4',
    gap: 12,
  },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FCE3D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerIcon: { fontSize: 24 },
  headerTextWrap: { flex: 1, gap: 6 },
  title: { fontSize: 20, fontWeight: '800', color: '#1f2937' },
  subtitle: { fontSize: 13, color: '#6B7280', lineHeight: 19 },

  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    gap: 6,
  },
  statusChipOn: { backgroundColor: '#E7F7EE' },
  statusChipOff: { backgroundColor: '#F1F1F1' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusDotOn: { backgroundColor: '#27AE60' },
  statusDotOff: { backgroundColor: '#9CA3AF' },
  statusChipText: { fontSize: 12, fontWeight: '700' },
  statusChipTextOn: { color: '#1E8E4E' },
  statusChipTextOff: { color: '#6B7280' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#EEEEEE',
  },
  cardHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },

  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowTextWrap: { flex: 1, paddingRight: 12, gap: 2 },
  label: { fontSize: 16, fontWeight: '700', color: '#1f2937' },
  helper: { fontSize: 13, color: '#9CA3AF' },

  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  permLabel: { fontSize: 15, color: '#374151', fontWeight: '600' },
  permRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  permDivider: { height: 1, backgroundColor: '#F3F4F6', marginVertical: 8 },

  pill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 20 },
  pillOk: { backgroundColor: '#E7F7EE' },
  pillOff: { backgroundColor: '#FDECEC' },
  pillText: { fontSize: 12, fontWeight: '700' },
  pillTextOk: { color: '#1E8E4E' },
  pillTextOff: { color: '#C0392B' },

  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  status: { fontSize: 13, color: '#EF7E56', flex: 1, fontWeight: '600' },
  meta: { fontSize: 13, color: '#6B7280', paddingHorizontal: 4 },
  link: { fontSize: 14, color: '#EF7E56', fontWeight: '700' },

  promptCard: {
    backgroundColor: '#FFF8F5',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FBE0D4',
    gap: 8,
  },
  promptTitle: { fontSize: 15, fontWeight: '800', color: '#C65B33' },
  promptBody: { fontSize: 13, color: '#8A5A45', lineHeight: 19 },
  promptActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 16,
    marginTop: 4,
  },
  promptLater: { fontSize: 14, color: '#9CA3AF', fontWeight: '700' },
  promptButton: {
    backgroundColor: '#EF7E56',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  promptButtonText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  warningCard: {
    backgroundColor: '#FEF6E7',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F7E0B0',
  },
  warning: { fontSize: 13, color: '#B45309', lineHeight: 19 },

  cardTitle: { fontSize: 15, fontWeight: '800', color: '#1f2937', marginBottom: 10 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 12,
  },
  eventKey: { fontSize: 13, color: '#9CA3AF', fontWeight: '600' },
  eventValue: { fontSize: 13, color: '#374151', fontWeight: '600', flexShrink: 1 },
  riskPill: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 20 },
  riskPillOn: { backgroundColor: '#FDECEC' },
  riskPillOff: { backgroundColor: '#E7F7EE' },
  riskPillText: { fontSize: 12, fontWeight: '700' },
  riskPillTextOn: { color: '#C0392B' },
  riskPillTextOff: { color: '#1E8E4E' },
  preview: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 10,
    lineHeight: 17,
    fontStyle: 'italic',
  },

  muted: { fontSize: 13, color: '#9CA3AF', paddingHorizontal: 4 },
  errorCard: {
    backgroundColor: '#FDECEC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F5C6C6',
  },
  error: { fontSize: 13, color: '#C0392B' },

  button: {
    marginTop: 4,
    backgroundColor: '#EF7E56',
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonSecondary: {
    backgroundColor: '#FFF8F5',
    borderWidth: 1.5,
    borderColor: '#EF7E56',
  },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  buttonTextSecondary: { color: '#EF7E56' },
});

export default ScreenMonitor;
