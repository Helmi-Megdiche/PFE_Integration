/** Root stack for SafeGuard mission overlay navigation (integrated child app). */
export type RootStackParamList = {
  AppMain: undefined;
  MissionScreen: {
    missionId: string;
    title: string;
    description: string;
    points: number;
    missionType: string;
    metadata: Record<string, unknown>;
  };
};
