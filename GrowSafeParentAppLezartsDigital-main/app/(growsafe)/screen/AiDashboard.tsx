import { useSession } from '@/context/ctx';
import { getPfeChildId } from '@/lib/childMapping';
import {
  normalizePfeInterests,
  PFE_INTEREST_OPTIONS,
  type PfeInterest,
} from '@/lib/pfeInterests';
import axiosInstance from '@/lib/config';
import {
  approveMission,
  createReward,
  deleteReward,
  fetchBadgeCatalog,
  fetchChildInterests,
  fetchChildMissions,
  fetchChildScores,
  fetchParentRewards,
  fetchScoreTrend,
  rejectMission,
  updateChildInterests,
  type BadgeItem,
  type DailyScore,
  type MissionItem,
  type RewardItem,
} from '@/service/pfeApi';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NavBar from './NavBar';

interface ChildOption {
  idenf: number;
  name: string;
}

export default function AiDashboard() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams();
  const { session, pfeBridgeReady, syncPfeBridge } = useSession();

  const routeIdenf = useMemo(() => {
    const raw = Array.isArray(params.idenf) ? params.idenf[0] : params.idenf;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [params.idenf]);

  const routeChildName = useMemo(() => {
    const raw = Array.isArray(params.childName) ? params.childName[0] : params.childName;
    return raw ? String(raw) : null;
  }, [params.childName]);

  const [children, setChildren] = useState<ChildOption[]>([]);
  const [selectedIdenf, setSelectedIdenf] = useState<number | null>(routeIdenf);
  const [pfeChildId, setPfeChildId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [scores, setScores] = useState<DailyScore | null>(null);
  const [trend, setTrend] = useState<DailyScore[]>([]);
  const [pendingApproval, setPendingApproval] = useState<MissionItem[]>([]);
  const [completedMissions, setCompletedMissions] = useState<MissionItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<PfeInterest[]>([]);
  const [savingInterests, setSavingInterests] = useState(false);
  const [badgesModalVisible, setBadgesModalVisible] = useState(false);

  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [rewardPoints, setRewardPoints] = useState('');

  const parentId = useMemo(() => {
    const parsed = Number(session?.parent?.idp);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [session]);

  const selectedChildName = useMemo(() => {
    if (routeChildName && selectedIdenf === routeIdenf) {
      return routeChildName;
    }
    const found = children.find((c) => c.idenf === selectedIdenf);
    return found?.name ?? t('aiDashboard.childFallback');
  }, [children, routeChildName, routeIdenf, selectedIdenf, t]);

  const fetchGrowSafeChildren = useCallback(async () => {
    if (!parentId) {
      setChildren([]);
      return;
    }
    try {
      const res = await axiosInstance.get(`/enfants/getAllChildByIdParent/${parentId}`);
      const list = Array.isArray(res.data) ? res.data : [];
      const mapped = list.map((item: any) => ({
        idenf: item.idenf,
        name: `${item.nom ?? ''} ${item.prenom ?? ''}`.trim() || 'Child',
      }));
      setChildren(mapped);
      if (!selectedIdenf && mapped.length > 0) {
        setSelectedIdenf(mapped[0].idenf);
      }
    } catch {
      setChildren([]);
    }
  }, [parentId, selectedIdenf]);

  const loadAiData = useCallback(
    async (idenf: number, growsafeToken?: string) => {
      setError(null);
      const childUuid = await getPfeChildId(idenf, growsafeToken);
      setPfeChildId(childUuid);

      if (!childUuid) {
        setScores(null);
        setTrend([]);
        setPendingApproval([]);
        setCompletedMissions([]);
        setBadges([]);
        setSelectedInterests([]);
        setError(t('aiDashboard.mappingFailed'));
        return;
      }

      const [scoreRes, trendRes, missionsRes, badgesRes, rewardsRes, interestsRes] =
        await Promise.all([
          fetchChildScores(childUuid).catch(() => null),
          fetchScoreTrend(childUuid, 7).catch(() => ({ scores: [] as DailyScore[] })),
          fetchChildMissions(childUuid).catch(() => ({
            pendingApproval: [],
            completed: [],
          })),
          fetchBadgeCatalog(childUuid).catch(() => ({ badges: [] as BadgeItem[] })),
          fetchParentRewards().catch(() => [] as RewardItem[]),
          fetchChildInterests(childUuid).catch(() => [] as string[]),
        ]);

      setScores(scoreRes);
      setTrend(trendRes.scores ?? []);
      setPendingApproval(missionsRes.pendingApproval ?? []);
      setCompletedMissions((missionsRes.completed ?? []).slice(0, 10));
      setBadges(badgesRes.badges ?? []);
      setRewards(rewardsRes);
      setSelectedInterests(normalizePfeInterests(interestsRes ?? []));
    },
    [t],
  );

  const refreshAll = useCallback(async () => {
    if (!pfeBridgeReady) {
      const ok = await syncPfeBridge();
      if (!ok) {
        setError(t('aiDashboard.bridgeUnavailable'));
        setLoading(false);
        return;
      }
    }

    await fetchGrowSafeChildren();
    const idenf = selectedIdenf ?? routeIdenf;
    if (!idenf) {
      setLoading(false);
      setError(t('aiDashboard.noChildSelected'));
      return;
    }

    await loadAiData(idenf, session?.token);
  }, [
    fetchGrowSafeChildren,
    loadAiData,
    pfeBridgeReady,
    routeIdenf,
    selectedIdenf,
    session?.token,
    syncPfeBridge,
    t,
  ]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        setLoading(true);
        try {
          if (active) {
            await refreshAll();
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      })();
      return () => {
        active = false;
        setBadgesModalVisible(false);
      };
    }, [refreshAll]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  };

  const onSelectChild = async (idenf: number) => {
    setSelectedIdenf(idenf);
    setBadgesModalVisible(false);
    setLoading(true);
    try {
      await loadAiData(idenf, session?.token);
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (interest: PfeInterest) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((item) => item !== interest)
        : [...prev, interest],
    );
  };

  const earnedBadgeCount = useMemo(
    () => badges.filter((badge) => badge.earned).length,
    [badges],
  );

  const badgesByCategory = useMemo(() => {
    const order = ['point', 'mission', 'age', 'special'] as const;
    const groups = new Map<string, BadgeItem[]>();
    for (const category of order) {
      groups.set(category, []);
    }
    for (const badge of badges) {
      const category = badge.category ?? 'special';
      const list = groups.get(category) ?? groups.get('special')!;
      list.push(badge);
    }
    return order
      .map((category) => ({
        category,
        items: groups.get(category) ?? [],
      }))
      .filter((group) => group.items.length > 0);
  }, [badges]);

  const handleApprove = async (missionId: string) => {
    try {
      await approveMission(missionId);
      if (selectedIdenf) {
        await loadAiData(selectedIdenf, session?.token);
      }
    } catch (err: any) {
      Alert.alert(t('aiDashboard.errorTitle'), err?.message ?? t('aiDashboard.actionFailed'));
    }
  };

  const handleReject = async (missionId: string) => {
    try {
      await rejectMission(missionId);
      if (selectedIdenf) {
        await loadAiData(selectedIdenf, session?.token);
      }
    } catch (err: any) {
      Alert.alert(t('aiDashboard.errorTitle'), err?.message ?? t('aiDashboard.actionFailed'));
    }
  };

  const handleCreateReward = async () => {
    if (!rewardTitle.trim() || !rewardPoints.trim()) {
      Alert.alert(t('aiDashboard.errorTitle'), t('aiDashboard.rewardFieldsRequired'));
      return;
    }
    try {
      await createReward({
        title: rewardTitle.trim(),
        description: rewardDescription.trim(),
        pointsRequired: Number(rewardPoints),
      });
      setRewardTitle('');
      setRewardDescription('');
      setRewardPoints('');
      setRewards(await fetchParentRewards());
    } catch (err: any) {
      Alert.alert(t('aiDashboard.errorTitle'), err?.message ?? t('aiDashboard.actionFailed'));
    }
  };

  const handleDeleteReward = async (rewardId: string) => {
    try {
      await deleteReward(rewardId);
      setRewards(await fetchParentRewards());
    } catch (err: any) {
      Alert.alert(t('aiDashboard.errorTitle'), err?.message ?? t('aiDashboard.actionFailed'));
    }
  };

  const handleSaveInterests = async () => {
    if (!pfeChildId) {
      return;
    }
    try {
      setSavingInterests(true);
      await updateChildInterests(pfeChildId, selectedInterests);
      Alert.alert(t('aiDashboard.successTitle'), t('aiDashboard.interestsSaved'));
    } catch (err: any) {
      Alert.alert(t('aiDashboard.errorTitle'), err?.message ?? t('aiDashboard.actionFailed'));
    } finally {
      setSavingInterests(false);
    }
  };

  const maxTrendScore = Math.max(
    1,
    ...trend.map((s) => Math.max(s.addictionScore ?? 0, s.wellbeingScore ?? 0)),
  );

  const renderBadgeCatalog = () =>
    badgesByCategory.map((group) => (
      <View key={group.category} style={styles.badgeCategoryBlock}>
        <Text style={styles.badgeCategoryTitle}>
          {t(`aiDashboard.badgeCategories.${group.category}`)}
        </Text>
        <View style={styles.badgeGrid}>
          {group.items.map((badge) => (
            <View
              key={badge.id}
              style={[
                styles.badgeCard,
                badge.earned ? styles.badgeCardEarned : styles.badgeCardLocked,
              ]}
            >
              <Text style={styles.badgeIcon}>{badge.icon ?? '🏅'}</Text>
              <Text style={styles.badgeName}>{badge.name}</Text>
              <Text style={styles.badgeDesc} numberOfLines={2}>
                {badge.description}
              </Text>
              {badge.pointsAwarded ? (
                <Text style={styles.badgeBonus}>
                  +{badge.pointsAwarded} {t('aiDashboard.points')}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.badgeStatus,
                  badge.earned ? styles.badgeStatusEarned : styles.badgeStatusLocked,
                ]}
              >
                {badge.earned ? t('aiDashboard.badgeEarned') : t('aiDashboard.badgeLocked')}
              </Text>
            </View>
          ))}
        </View>
      </View>
    ));

  return (
    <View style={styles.container}>
      <NavBar />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#EF7E56" />
        }
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color="#EF7E56" />
          </TouchableOpacity>
          <Text style={styles.title}>{t('aiDashboard.title')}</Text>
        </View>

        <Text style={styles.subtitle}>{selectedChildName}</Text>

        {children.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.childPicker}>
            {children.map((child) => (
              <TouchableOpacity
                key={child.idenf}
                style={[
                  styles.childChip,
                  selectedIdenf === child.idenf && styles.childChipActive,
                ]}
                onPress={() => void onSelectChild(child.idenf)}
              >
                <Text
                  style={[
                    styles.childChipText,
                    selectedIdenf === child.idenf && styles.childChipTextActive,
                  ]}
                >
                  {child.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <ActivityIndicator size="large" color="#EF7E56" style={{ marginTop: 24 }} />
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {!loading && !error && !scores ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.scoresTitle')}</Text>
            <Text style={styles.emptyText}>{t('aiDashboard.noScoresYet')}</Text>
          </View>
        ) : null}

        {!loading && !error && scores ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.scoresTitle')}</Text>
            <View style={styles.scoreRow}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t('aiDashboard.addictionScore')}</Text>
                <Text style={styles.scoreValue}>{scores.addictionScore ?? '—'}</Text>
              </View>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t('aiDashboard.wellbeingScore')}</Text>
                <Text style={styles.scoreValue}>{scores.wellbeingScore ?? '—'}</Text>
              </View>
            </View>
            <View style={styles.scoreRow}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t('aiDashboard.level')}</Text>
                <Text style={styles.scoreValue}>{scores.level ?? 1}</Text>
              </View>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t('aiDashboard.points')}</Text>
                <Text style={styles.scoreValue}>{scores.totalPoints ?? 0}</Text>
              </View>
            </View>
            {scores.date ? (
              <Text style={styles.metaText}>
                {t('aiDashboard.asOf')} {scores.date}
              </Text>
            ) : null}
          </View>
        ) : null}

        {!loading && trend.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.trendTitle')}</Text>
            <View style={styles.trendRow}>
              {trend.map((point) => (
                <View key={`${point.date}-${point.childId}`} style={styles.trendItem}>
                  <View style={styles.trendBars}>
                    <View
                      style={[
                        styles.trendBarAddiction,
                        { height: Math.max(8, (point.addictionScore / maxTrendScore) * 72) },
                      ]}
                    />
                    <View
                      style={[
                        styles.trendBarWellbeing,
                        { height: Math.max(8, (point.wellbeingScore / maxTrendScore) * 72) },
                      ]}
                    />
                  </View>
                  <Text style={styles.trendDate}>{point.date?.slice(5)}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.legend}>
              <Text style={styles.legendAddiction}>■</Text> {t('aiDashboard.addictionScore')}{' '}
              <Text style={styles.legendWellbeing}>■</Text> {t('aiDashboard.wellbeingScore')}
            </Text>
          </View>
        ) : null}

        {!loading ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.pendingMissions')}</Text>
            {pendingApproval.length === 0 ? (
              <Text style={styles.emptyText}>{t('aiDashboard.noPending')}</Text>
            ) : (
              pendingApproval.map((mission) => (
                <View key={mission.id} style={styles.missionCard}>
                  <Text style={styles.missionTitle}>{mission.title}</Text>
                  <Text style={styles.missionDesc}>{mission.description}</Text>
                  <Text style={styles.missionMeta}>
                    {(mission as any).triggerReason ?? mission.type ?? 'mission'} · {mission.points}{' '}
                    {t('aiDashboard.points')}
                  </Text>
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={styles.approveBtn}
                      onPress={() => void handleApprove(mission.id)}
                    >
                      <Text style={styles.approveText}>{t('aiDashboard.approve')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.rejectBtn}
                      onPress={() => void handleReject(mission.id)}
                    >
                      <Text style={styles.rejectText}>{t('aiDashboard.reject')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>
        ) : null}

        {!loading ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.completedMissions')}</Text>
            {completedMissions.length === 0 ? (
              <Text style={styles.emptyText}>{t('aiDashboard.noCompleted')}</Text>
            ) : (
              completedMissions.map((mission) => (
                <View key={mission.id} style={styles.historyItem}>
                  <Text style={styles.missionTitle}>{mission.title}</Text>
                  <Text style={styles.missionMeta}>
                    {mission.points} {t('aiDashboard.points')}
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}

        {!loading ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.badges')}</Text>
            <Text style={styles.badgeSummary}>
              {t('aiDashboard.badgesEarned', {
                earned: earnedBadgeCount,
                total: badges.length,
              })}
            </Text>
            {badges.length === 0 ? (
              <Text style={styles.emptyText}>{t('aiDashboard.noBadges')}</Text>
            ) : (
              <>
                {earnedBadgeCount > 0 ? (
                  <View style={styles.badgePreviewRow}>
                    {badges
                      .filter((badge) => badge.earned)
                      .slice(0, 5)
                      .map((badge) => (
                        <Text key={badge.id} style={styles.badgePreviewIcon}>
                          {badge.icon ?? '🏅'}
                        </Text>
                      ))}
                  </View>
                ) : null}

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setBadgesModalVisible(true)}
                >
                  <Ionicons name="ribbon-outline" size={18} color="#EF7E56" />
                  <Text style={styles.secondaryBtnText}>{t('aiDashboard.viewAllBadges')}</Text>
                  <Ionicons name="chevron-forward" size={18} color="#EF7E56" />
                </TouchableOpacity>
              </>
            )}
          </View>
        ) : null}

        {!loading ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.interests')}</Text>
            <Text style={styles.interestsHint}>{t('aiDashboard.interestsHint')}</Text>
            <View style={styles.interestGrid}>
              {PFE_INTEREST_OPTIONS.map((interest) => {
                const active = selectedInterests.includes(interest);
                return (
                  <TouchableOpacity
                    key={interest}
                    style={[styles.interestChip, active && styles.interestChipActive]}
                    onPress={() => toggleInterest(interest)}
                  >
                    <Text
                      style={[
                        styles.interestChipText,
                        active && styles.interestChipTextActive,
                      ]}
                    >
                      {t(`aiDashboard.interestOptions.${interest}`)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, savingInterests && styles.primaryBtnDisabled]}
              onPress={() => void handleSaveInterests()}
              disabled={savingInterests}
            >
              <Text style={styles.primaryBtnText}>
                {savingInterests ? t('aiDashboard.saving') : t('aiDashboard.saveInterests')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {!loading ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t('aiDashboard.rewards')}</Text>
            <TextInput
              style={styles.input}
              value={rewardTitle}
              onChangeText={setRewardTitle}
              placeholder={t('aiDashboard.rewardTitlePlaceholder')}
              placeholderTextColor="#999"
            />
            <TextInput
              style={styles.input}
              value={rewardDescription}
              onChangeText={setRewardDescription}
              placeholder={t('aiDashboard.rewardDescPlaceholder')}
              placeholderTextColor="#999"
            />
            <TextInput
              style={styles.input}
              value={rewardPoints}
              onChangeText={setRewardPoints}
              placeholder={t('aiDashboard.rewardPointsPlaceholder')}
              placeholderTextColor="#999"
              keyboardType="numeric"
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleCreateReward()}>
              <Text style={styles.primaryBtnText}>{t('aiDashboard.createReward')}</Text>
            </TouchableOpacity>

            {rewards.length === 0 ? (
              <Text style={styles.emptyText}>{t('aiDashboard.noRewards')}</Text>
            ) : (
              rewards.map((reward) => (
                <View key={reward.id} style={styles.rewardItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.missionTitle}>{reward.title}</Text>
                    <Text style={styles.missionDesc}>{reward.description}</Text>
                    <Text style={styles.missionMeta}>
                      {reward.pointsRequired} {t('aiDashboard.points')}
                      {reward.isClaimed ? ` · ${t('aiDashboard.claimed')}` : ''}
                    </Text>
                  </View>
                  {!reward.isClaimed ? (
                    <TouchableOpacity onPress={() => void handleDeleteReward(reward.id)}>
                      <Ionicons name="trash-outline" size={20} color="#C0392B" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={badgesModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setBadgesModalVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t('aiDashboard.badges')}</Text>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setBadgesModalVisible(false)}
            >
              <Ionicons name="close" size={24} color="#EF7E56" />
            </TouchableOpacity>
          </View>
          <Text style={styles.modalSubtitle}>
            {t('aiDashboard.badgesEarned', {
              earned: earnedBadgeCount,
              total: badges.length,
            })}
          </Text>
          <ScrollView
            style={styles.modalScroll}
            contentContainerStyle={styles.modalScrollContent}
          >
            {badges.length === 0 ? (
              <Text style={styles.emptyText}>{t('aiDashboard.noBadges')}</Text>
            ) : (
              renderBadgeCatalog()
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  backBtn: { marginRight: 8, padding: 4 },
  title: { fontSize: 24, fontWeight: '800', color: '#EF7E56' },
  subtitle: { fontSize: 16, color: '#444', marginBottom: 12 },
  childPicker: { marginBottom: 12 },
  childChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F2F2F2',
    marginRight: 8,
  },
  childChipActive: { backgroundColor: '#EF7E56' },
  childChipText: { color: '#333', fontWeight: '600' },
  childChipTextActive: { color: '#fff' },
  errorText: { color: '#C0392B', marginVertical: 12, textAlign: 'center' },
  card: {
    backgroundColor: '#FAFAFA',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#333', marginBottom: 12 },
  scoreRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  scoreBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  scoreLabel: { fontSize: 12, color: '#666', marginBottom: 4 },
  scoreValue: { fontSize: 22, fontWeight: '800', color: '#EF7E56' },
  metaText: { fontSize: 12, color: '#888' },
  trendRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  trendItem: { alignItems: 'center', flex: 1 },
  trendBars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 80 },
  trendBarAddiction: { width: 8, backgroundColor: '#E74C3C', borderRadius: 4 },
  trendBarWellbeing: { width: 8, backgroundColor: '#27AE60', borderRadius: 4 },
  trendDate: { fontSize: 10, color: '#666', marginTop: 4 },
  legend: { fontSize: 11, color: '#666', marginTop: 8 },
  legendAddiction: { color: '#E74C3C' },
  legendWellbeing: { color: '#27AE60' },
  missionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  missionTitle: { fontSize: 15, fontWeight: '700', color: '#222' },
  missionDesc: { fontSize: 13, color: '#555', marginTop: 4 },
  missionMeta: { fontSize: 12, color: '#888', marginTop: 6 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  approveBtn: {
    flex: 1,
    backgroundColor: '#27AE60',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  approveText: { color: '#fff', fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#FADBD8',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rejectText: { color: '#C0392B', fontWeight: '700' },
  historyItem: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  badgeItem: { marginBottom: 8 },
  badgeSummary: { fontSize: 13, color: '#666', marginBottom: 12 },
  badgePreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  badgePreviewIcon: { fontSize: 28 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#EF7E56',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: '#FFF8F5',
    marginTop: 4,
  },
  secondaryBtnText: { color: '#EF7E56', fontWeight: '700', fontSize: 14 },
  modalContainer: { flex: 1, backgroundColor: '#FAFAFA' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#EF7E56' },
  modalCloseBtn: { padding: 4 },
  modalSubtitle: {
    fontSize: 13,
    color: '#666',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  modalScroll: { flex: 1 },
  modalScrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  badgeCategoryBlock: { marginBottom: 14 },
  badgeCategoryTitle: { fontSize: 14, fontWeight: '700', color: '#555', marginBottom: 8 },
  badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badgeCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E5E5',
  },
  badgeCardEarned: { borderColor: '#27AE60', backgroundColor: '#F6FFF8' },
  badgeCardLocked: { opacity: 0.75 },
  badgeIcon: { fontSize: 26, textAlign: 'center', marginBottom: 6 },
  badgeName: { fontWeight: '700', color: '#333', textAlign: 'center' },
  badgeDesc: { fontSize: 11, color: '#666', marginTop: 4, textAlign: 'center' },
  badgeBonus: { fontSize: 11, color: '#EF7E56', marginTop: 6, textAlign: 'center', fontWeight: '600' },
  badgeStatus: { fontSize: 11, marginTop: 8, textAlign: 'center', fontWeight: '700' },
  badgeStatusEarned: { color: '#27AE60' },
  badgeStatusLocked: { color: '#999' },
  interestsHint: { fontSize: 13, color: '#666', marginBottom: 12 },
  interestGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  interestChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F2F2F2',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  interestChipActive: { backgroundColor: '#EF7E56', borderColor: '#EF7E56' },
  interestChipText: { color: '#333', fontWeight: '600', fontSize: 13 },
  interestChipTextActive: { color: '#fff' },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    color: '#222',
  },
  primaryBtn: {
    backgroundColor: '#EF7E56',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#fff', fontWeight: '800' },
  rewardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
  },
  emptyText: { color: '#777', fontStyle: 'italic' },
});
