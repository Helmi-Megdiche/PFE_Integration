import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  Image,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { getTaskByIdEnf, updateTaskStatus } from '../api/taskApi';
import { useAuth } from '../context/AuthProvider';
import { useTranslation } from "react-i18next";
import { DrawerActions } from '@react-navigation/native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type Task = {
  id: string;
  title: string;
  description: string;
  score: number;
  done: boolean;
};

type Props = NativeStackScreenProps<RootStackParamList, 'TodoList'>;

export default function TodoList({ navigation }: Props) {
  const { user, token, setUser } = useAuth();
  const { t } = useTranslation();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const [loadingTaskId, setLoadingTaskId] = useState<string | null>(null);

  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.1);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);

  const loadTasks = async () => {
    try {
      const idenf =
        user?.idenf ??
        user?.id ??
        user?.enfant?.idenf ??
        user?.enfant?.id;

      if (!idenf) {
        return;
      }

      const apiTasks = await getTaskByIdEnf(Number(idenf), token);

      const normalizedTasks: Task[] = apiTasks.map((task: any) => ({
        id: String(task.id),
        title: task.title ?? '',
        description: task.description ?? '',
        score: Number(task.score ?? 0),
        done: task.statusBar === 'completed',
      }));

      setTasks(normalizedTasks);

      const totalScoreFromBackend = normalizedTasks.reduce(
        (sum, task) => sum + (task.done ? Number(task.score || 0) : 0),
        0
      );

      setUser((prev: any) => {
        if (!prev) return prev;

        return {
          ...prev,
          score: totalScoreFromBackend,
        };
      });
    } catch (error: any) {
      Alert.alert(
        t("screens.TodoList.Erreur"),
        error?.message || t("screens.TodoList.loadTasksError")
      );
    }
  };

  useEffect(() => {
    loadTasks();
  }, [user?.idenf, token]);

  const totalScore = useMemo(
    () => tasks.reduce((sum, t) => sum + (t.done ? t.score : 0), 0),
    [tasks]
  );

  const completedCount = useMemo(() => tasks.filter(t => t.done).length, [tasks]);

  const toggleDone = async (taskId: string) => {
    try {
      const currentTask = tasks.find(t => t.id === taskId);

      if (!currentTask) return;

      const nextStatus = currentTask.done ? 'pending' : 'completed';

      setLoadingTaskId(taskId);

      await updateTaskStatus(Number(taskId), nextStatus, token);

      const updatedTasks = tasks.map(t =>
        t.id === taskId ? { ...t, done: nextStatus === 'completed' } : t
      );

      setTasks(updatedTasks);

      const updatedTotalScore = updatedTasks.reduce(
        (sum, t) => sum + (t.done ? Number(t.score || 0) : 0),
        0
      );

      setUser((prev: any) => {
        if (!prev) return prev;

        return {
          ...prev,
          score: updatedTotalScore,
        };
      });
    } catch (error: any) {
      Alert.alert(
        t("screens.TodoList.Erreur"),
        error?.message || t("screens.TodoList.updateTaskError")
      );
    } finally {
      setLoadingTaskId(null);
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

        {/* HEADER BUTTONS */}
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.burgerButton}
            activeOpacity={0.8}
            onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
          >
            <Text style={styles.burgerText}>☰</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.backButton}
            activeOpacity={0.85}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonIcon}>←</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.imageWrapper}>
          <Image
            source={require('../../assets/images/ToDoList.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.TodoList.title")}</Text>

            <View style={styles.topBar}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreLabel}>{t("screens.TodoList.scoreLabel")}</Text>
                <Text style={styles.scoreValue}>{totalScore}</Text>
                <Text style={styles.scoreSub}>
                  {completedCount}/{tasks.length} {t("screens.TodoList.tasksCount")}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.giftButton}
                onPressIn={handlePrimaryPressIn}
                onPressOut={handlePrimaryPressOut}
                onPress={() => navigation.navigate('Getgift')}
                activeOpacity={0.85}
              >
                <Text style={styles.giftButtonText}>{t("screens.TodoList.giftButtonText")}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {tasks.map(task => (
                <View key={task.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{task.title}</Text>
                    <Text style={styles.rowDesc}>{task.description}</Text>

                    <View style={styles.metaLine}>
                      <Text style={styles.metaText}>
                        {t("screens.TodoList.scoreText")} <Text style={styles.metaStrong}>{task.score}</Text>
                      </Text>

                      <View
                        style={[
                          styles.statusPill,
                          task.done ? styles.statusDone : styles.statusTodo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            task.done ? styles.statusTextDone : styles.statusTextTodo,
                          ]}
                        >
                          {task.done
                            ? t("screens.TodoList.statusDone")
                            : t("screens.TodoList.statusTodo")}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.checkButton, task.done ? styles.checkButtonDone : null]}
                    activeOpacity={0.85}
                    onPress={() => toggleDone(task.id)}
                    disabled={loadingTaskId === task.id}
                  >
                    <Text
                      style={[
                        styles.checkButtonText,
                        task.done ? styles.checkButtonTextDone : null,
                      ]}
                    >
                      {loadingTaskId === task.id
                        ? t("screens.TodoList.loading")
                        : task.done
                        ? t("screens.TodoList.cancel")
                        : t("screens.TodoList.complete")}
                    </Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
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

  headerButtons: {
    position: 'absolute',
    top: 0,
    left: 10,
    right: 30,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 9999,
    elevation: 9999,
  },

  burgerButton: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },

  burgerText: {
    color: '#000000',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 40,
  },

  backButton: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButtonIcon: {
    color: '#000000',
    fontSize: 70,
    fontWeight: '800',
    lineHeight: 50,
    marginTop: -20,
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
    marginTop: 20,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.75, 380),
    height: 380,
    resizeMode: 'contain',
  },

  cardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: -80,
  },

  card: {
    height: CARD_HEIGHT,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
    paddingBottom: 20,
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
    marginBottom: 14,
    color: '#EF7E56',
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },

  scoreBox: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },

  scoreLabel: {
    color: '#6FA3D9',
    fontWeight: '800',
    fontSize: 12,
  },

  scoreValue: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 22,
    marginTop: 2,
  },

  scoreSub: {
    color: '#666',
    marginTop: 2,
    fontWeight: '600',
    fontSize: 12,
  },

  giftButton: {
    backgroundColor: '#ECE378',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  giftButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 13,
  },

  list: {
    flex: 1,
  },

  listContent: {
    paddingBottom: 18,
  },

  row: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F1F1',
  },

  rowTitle: {
    color: '#222',
    fontWeight: '900',
    fontSize: 15,
    marginBottom: 2,
  },

  rowDesc: {
    color: '#666',
    fontWeight: '600',
    fontSize: 13,
    marginBottom: 8,
  },

  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  metaText: {
    color: '#333',
    fontWeight: '700',
    fontSize: 12,
  },

  metaStrong: {
    color: '#E04381',
    fontWeight: '900',
  },

  statusPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },

  statusTodo: {
    backgroundColor: '#F3F4F6',
  },

  statusDone: {
    backgroundColor: '#ECE378',
  },

  statusText: {
    fontWeight: '900',
    fontSize: 12,
  },

  statusTextTodo: {
    color: '#6FA3D9',
  },

  statusTextDone: {
    color: '#E04381',
  },

  checkButton: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },

  checkButtonDone: {
    backgroundColor: '#E04381',
  },

  checkButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
  },

  checkButtonTextDone: {
    color: '#FFFFFF',
  },
});