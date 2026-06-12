import axiosInstance from "@/lib/config";
import { Ionicons } from "@expo/vector-icons";
import { Link } from "expo-router";
import React, { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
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

export default function AddGift() {
  const [name, setName] = useState("");
  const [score, setScore] = useState("");
  const [gifts, setGifts] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedChildId, setSelectedChildId] = useState(null);
  const { t, i18n } = useTranslation();

  const handleBackPress = () => {
    console.log("Back button pressed");
    // Add your navigation logic here
  };

  const fetchTasks = useCallback(async (childId = selectedChildId) => {
    if (!childId) {
      setGifts([]);
      return;
    }

    try {
      const res = await axiosInstance.get(`/gift/child/${childId}`);
      setGifts(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      if (error?.response?.status === 404) {
        setGifts([]);
        return;
      }
      console.log("Fetch tasks error:", error);
      setGifts([]);
    }
  }, [selectedChildId]);

  const loadSelectedChild = useCallback(async () => {
    try {
      const storedChild = await AsyncStorage.getItem(SELECTED_CHILD_KEY);

      if (!storedChild) {
        setSelectedChildId(null);
        setGifts([]);
        return;
      }

      const parsedChild = JSON.parse(storedChild);
      const childId = Number(parsedChild?.id);

      if (!childId) {
        setSelectedChildId(null);
        setGifts([]);
        return;
      }

      setSelectedChildId(childId);
      await fetchTasks(childId);
    } catch (error) {
      console.log("Load selected child error:", error);
      setSelectedChildId(null);
      setGifts([]);
    }
  }, [fetchTasks]);

  useFocusEffect(
    useCallback(() => {
      loadSelectedChild();
    }, [loadSelectedChild])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchTasks();
    setRefreshing(false);
  }, [fetchTasks]);

  const handleCreateTask = async () => {
    if (!name || !score) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    if (!selectedChildId) {
      Alert.alert("Error", "No child selected");
      return;
    }

    try {
      await axiosInstance.post("/gift", {
        name,
        score: Number(score),
        statusBar: "pending",
        idenf: selectedChildId,
      });

      setName("");
      setScore("");
      fetchTasks(selectedChildId);
    } catch (error) {
      console.log("Create gift error:", error);
    }
  };

  const handleDeleteTask = async (id) => {
    try {
      await axiosInstance.delete(`/gift/${id}`);
      fetchTasks(selectedChildId);
    } catch (error) {
      console.log("Delete gift error:", error);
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
          ➕{t("growSafe.screen.AddGift.titleCardOne")}
        </Text>

        <TextInput
          placeholder={t("growSafe.screen.AddGift.taskHolder")}
          placeholderTextColor="#999"
          style={styles.input}
          value={name}
          onChangeText={setName}
        />
        <TextInput
          placeholder={t("growSafe.screen.AddGift.ScoreHolder")}
          placeholderTextColor="#999"
          style={styles.input}
          keyboardType="numeric"
          value={score}
          onChangeText={setScore}
        />

        <TouchableOpacity style={styles.button} onPress={handleCreateTask}>
          <Text style={styles.buttonText}>
            {t("growSafe.screen.AddGift.buttonCardOne")}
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
            📋{t("growSafe.screen.AddGift.titleCardTwo")}
          </Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {gifts.map((gift) => (
              <View key={gift.id} style={styles.taskItem}>
                <View>
                  <Text style={styles.taskTitle}>{gift.name}</Text>
                  <Text style={styles.taskDesc}>
                    {t("growSafe.screen.AddGift.scoreSubTitle")}: {gift.score}
                  </Text>
                  <Text style={styles.taskDesc}>
                    {t("growSafe.screen.AddGift.dateSubTitle")}:{" "}
                    {new Date(gift.createdAt).toLocaleString("fr-FR")}
                  </Text>

                  <TouchableOpacity onPress={() => handleDeleteTask(gift.id)}>
                    <Text style={{ color: "red", fontSize: 12 }}>
                      {t("growSafe.screen.AddGift.DeleteButton")}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.badge,
                    gift.statusBar === "completed" && styles.completed,
                  ]}
                >
                  <Text style={styles.badgeText}>{gift.statusBar}</Text>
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