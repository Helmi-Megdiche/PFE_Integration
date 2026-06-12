import axiosInstance from "@/lib/config";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Link, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const { width, height } = Dimensions.get("window");
const SELECTED_CHILD_KEY = "selected_child_for_task";

type TaskItem = {
  id: number;
  title: string;
  description: string;
  score: number;
  statusBar: "pending" | "completed";
  idenf: number;
  createdAt: string;
  updatedAt?: string;
};

export default function AddTask() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [score, setScore] = useState("");
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState<number | null>(null);
  const { t } = useTranslation();

  const handleBackPress = () => {
    console.log("Back button pressed");
  };

  const fetchTasks = useCallback(async (childId: number | null) => {
    if (!childId) {
      setTasks([]);
      return;
    }

    try {
      const res = await axiosInstance.get(`/task/child/${childId}`);
      const data = Array.isArray(res.data) ? res.data : [];
      setTasks(data);
    } catch (error) {
      console.log("Fetch tasks error:", error);
      setTasks([]);
    }
  }, []);

  const loadSelectedChildAndTasks = useCallback(async () => {
    try {
      const storedChild = await AsyncStorage.getItem(SELECTED_CHILD_KEY);

      if (!storedChild) {
        setSelectedChildId(null);
        setTasks([]);
        return;
      }

      const parsedChild = JSON.parse(storedChild);
      const childId = Number(parsedChild?.id);

      if (!childId) {
        setSelectedChildId(null);
        setTasks([]);
        return;
      }

      setSelectedChildId(childId);
      await fetchTasks(childId);
    } catch (error) {
      console.log("Load selected child error:", error);
      setSelectedChildId(null);
      setTasks([]);
    }
  }, [fetchTasks]);

  useFocusEffect(
    useCallback(() => {
      loadSelectedChildAndTasks();
    }, [loadSelectedChildAndTasks]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTasks(selectedChildId);
    setRefreshing(false);
  }, [fetchTasks, selectedChildId]);

  const handleCreateTask = async () => {
    if (!title || !description || !score) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    if (!selectedChildId) {
      Alert.alert("Error", "No child selected");
      return;
    }

    try {
      await axiosInstance.post("/task", {
        title,
        description,
        score: Number(score),
        statusBar: "pending",
        idenf: selectedChildId,
      });

      setTitle("");
      setDescription("");
      setScore("");
      fetchTasks(selectedChildId);
    } catch (error) {
      console.log("Create task error:", error);
    }
  };

  const handleDeleteTask = async (id: number) => {
    try {
      await axiosInstance.delete(`/task/${id}`);
      fetchTasks(selectedChildId);
    } catch (error) {
      console.log("Delete task error:", error);
    }
  };

  return (
    <View style={styles.container}>
      <Image
        source={require("../../../assets/images/ligneTwoMessenger.png")}
        style={styles.ligneTwo}
        resizeMode="contain"
      />

      <View style={styles.containerLigne}>
        <Image
          source={require("../../../assets/images/ligneleftSecondeWelcome.png")}
          style={styles.ligneOne}
          resizeMode="contain"
        />
      </View>

      {/* Back Button at Top Left */}
      <TouchableOpacity style={styles.backButton} onPress={handleBackPress}>
        <Link href="./ControllePage">
          <Ionicons name="arrow-back" size={28} color="#000000" />
        </Link>
      </TouchableOpacity>

      {/* CARD 1 */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          ➕{t("growSafe.screen.AddTask.titleCardOne")}
        </Text>

        <TextInput
          placeholder={t("growSafe.screen.AddTask.taskHolder")}
          placeholderTextColor="#999"
          style={styles.input}
          value={title}
          onChangeText={setTitle}
        />

        <TextInput
          placeholder={t("growSafe.screen.AddTask.DescriptionHolder")}
          placeholderTextColor="#999"
          style={[styles.input, styles.textArea]}
          multiline
          value={description}
          onChangeText={setDescription}
        />

        <TextInput
          placeholder={t("growSafe.screen.AddTask.ScoreHolder")}
          placeholderTextColor="#999"
          style={styles.input}
          keyboardType="numeric"
          value={score}
          onChangeText={setScore}
        />

        <TouchableOpacity style={styles.button} onPress={handleCreateTask}>
          <Text style={styles.buttonText}>
            {t("growSafe.screen.AddTask.buttonCardOne")}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* CARD 2 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            📋{t("growSafe.screen.AddTask.titleCardTwo")}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {tasks.map((task) => (
              <View key={task.id} style={styles.taskItem}>
                <View>
                  <Text style={styles.taskTitle}>{task.title}</Text>
                  <Text style={styles.taskDesc}>{task.description}</Text>
                  <Text style={styles.taskDesc}>
                    {t("growSafe.screen.AddTask.scoreSubTitle")}: {task.score}
                  </Text>
                  <Text style={styles.taskDesc}>
                    {t("growSafe.screen.AddTask.dateSubTitle")}:{" "}
                    {new Date(task.createdAt).toLocaleString("fr-FR")}
                  </Text>

                  <TouchableOpacity onPress={() => handleDeleteTask(task.id)}>
                    <Text style={{ color: "red", fontSize: 12 }}>
                      {t("growSafe.screen.AddTask.DeleteButton")}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.badge,
                    task.statusBar === "completed" && styles.completed,
                  ]}
                >
                  <Text style={styles.badgeText}>{task.statusBar}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

/* ================= STYLES (UNCHANGED) ================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3B39C",
    paddingHorizontal: width * 0.05,
  },
  backButton: {
    position: "absolute",
    top: 40,
    left: 20,
    zIndex: 10,
    padding: 10,
  },

  scrollView: {
    zIndex: 2,
  },

  scrollContent: {
    paddingTop: height * 0.02,
    paddingBottom: height * 0.05,
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 6,
    marginTop: 100,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
  },

  input: {
    backgroundColor: "#F2F2F2",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    color: "#000",
  },

  textArea: {
    height: 80,
    textAlignVertical: "top",
  },

  button: {
    backgroundColor: "#F3B39C",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },

  buttonText: {
    color: "#fff",
    fontWeight: "bold",
  },

  taskItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#F9F9F9",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },

  taskTitle: {
    fontWeight: "bold",
    color: "#333",
  },

  taskDesc: {
    fontSize: 12,
    color: "#777",
  },

  badge: {
    backgroundColor: "#FFA726",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },

  completed: {
    backgroundColor: "#66BB6A",
  },

  badgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },

  containerLigne: {
    position: "absolute",
    left: 0,
    top: height * 0.2,
    zIndex: 0,
  },

  ligneOne: {
    width: width * 1.2,
    height: height * 0.9,
    marginLeft: -width * 0.3,
    opacity: 0.8,
  },

  ligneTwo: {
    width: width * 0.9,
    height: height * 0.9,
    position: "absolute",
    alignSelf: "flex-end",
    top: height * 0.1,
    right: -120,
    zIndex: 0,
    opacity: 0.8,
  },
});
