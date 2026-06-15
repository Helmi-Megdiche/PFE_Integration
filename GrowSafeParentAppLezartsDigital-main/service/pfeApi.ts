import pfeAxios from '@/lib/pfeConfig';

export interface DailyScore {
  childId: string;
  date: string;
  addictionScore: number;
  wellbeingScore: number;
  totalPoints?: number;
  level?: number;
}

export interface MissionItem {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  points: number;
  createdAt?: string;
  completedAt?: string | null;
}

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  icon?: string;
  category?: string;
  earned?: boolean;
  earnedAt?: string | null;
  requirementType?: string | null;
  requirementValue?: number | null;
  requirementConfig?: Record<string, unknown> | null;
  pointsAwarded?: number;
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  pointsRequired: number;
  isClaimed: boolean;
}

export async function fetchChildScores(childId: string): Promise<DailyScore | null> {
  try {
    const res = await pfeAxios.get<DailyScore>(`/scores/${childId}`);
    return res.data;
  } catch (err: any) {
    if (err?.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function fetchScoreTrend(childId: string, days = 7) {
  const res = await pfeAxios.get<{ childId: string; days: number; scores: DailyScore[] }>(
    `/scores/${childId}/trend`,
    { params: { days } },
  );
  return res.data;
}

export async function fetchChildMissions(childId: string) {
  const res = await pfeAxios.get<{
    childId: string;
    pending: MissionItem[];
    pendingApproval: MissionItem[];
    completed: MissionItem[];
    expired: MissionItem[];
    failed: MissionItem[];
  }>(`/missions/child/${childId}`);
  return res.data;
}

export async function approveMission(missionId: string) {
  const res = await pfeAxios.post(`/missions/${missionId}/approve`);
  return res.data;
}

export async function rejectMission(missionId: string) {
  const res = await pfeAxios.post(`/missions/${missionId}/reject`);
  return res.data;
}

export async function fetchChildBadges(childId: string) {
  const res = await pfeAxios.get<{ childId: string; badges: BadgeItem[] }>(
    `/badges/child/${childId}`,
  );
  return res.data;
}

/** Full badge catalog with earned/locked status (used by AI dashboard). */
export async function fetchBadgeCatalog(childId: string) {
  const res = await pfeAxios.get<{ badges: BadgeItem[] }>('/badges', {
    params: { childId },
  });
  return res.data;
}

export async function fetchParentRewards() {
  const res = await pfeAxios.get<{ rewards: RewardItem[] }>('/rewards');
  return res.data.rewards ?? [];
}

export async function createReward(payload: {
  title: string;
  description: string;
  pointsRequired: number;
}) {
  const res = await pfeAxios.post<RewardItem>('/rewards', payload);
  return res.data;
}

export async function deleteReward(rewardId: string) {
  await pfeAxios.delete(`/rewards/${rewardId}`);
}

export async function fetchChildInterests(childId: string): Promise<string[]> {
  try {
    const res = await pfeAxios.get<{ childId: string; interests: string[] }>(
      `/child/interests/${childId}`,
    );
    return Array.isArray(res.data.interests) ? res.data.interests : [];
  } catch {
    return [];
  }
}

export async function updateChildInterests(childId: string, interests: string[]) {
  const res = await pfeAxios.put('/child/interests', { childId, interests });
  return res.data;
}
