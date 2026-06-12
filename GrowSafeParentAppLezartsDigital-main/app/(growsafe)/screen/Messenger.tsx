import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useFocusEffect } from '@react-navigation/native';
import { Link, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { io } from "socket.io-client";
import NavBar from './NavBar';
import { useSession } from '../../../context/ctx';
import axiosInstance from "@/lib/config";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
const SELECTED_CHILD_KEY = "selected_child_for_task";

const scaleSize = (size) => {
  const scaleFactor = Math.min(screenWidth / 375, screenHeight / 667);
  return size * scaleFactor;
};

const responsive = {
  imageWidth: Math.min(screenWidth * 1, scaleSize(1000)),
  imageHeight: Math.min(screenHeight * 0.5, scaleSize(1000)),
  rightImageHeight: Math.min(screenHeight * 0.45, scaleSize(500)),
  imageTop: -Math.min(screenHeight * 100, scaleSize(100)),
  rightImageTop: -Math.min(screenHeight * 100, scaleSize(100)),
  rightImageRight: Math.min(screenWidth * 100, scaleSize(170)),
  profileCardTop: Math.max(screenHeight * 0.09, scaleSize(70)),
  profileCardHeight: Math.max(screenHeight * 0.08, scaleSize(60)),
  messageAreaTop: Math.max(screenHeight * 0.18, scaleSize(130)),
  messageAreaBottom: Math.max(screenHeight * 0.15, scaleSize(100)),
  messageProfileSize: Math.max(screenWidth * 0.08, scaleSize(35)),
  cardPaddingVertical: Math.max(screenHeight * 0.05, scaleSize(40)),
  inputPaddingVertical: Math.max(screenHeight * 0.015, scaleSize(12)),
  inputMarginBottom: Math.max(screenHeight * 0.04, scaleSize(30)),
  buttonSize: Math.max(Math.min(screenWidth * 0.12, scaleSize(50)), 40),
  iconSize: Math.max(Math.min(screenWidth * 0.1, scaleSize(40)), 32),
  backButtonSize: Math.max(screenWidth * 0.07, scaleSize(30)),
  fontSize: Math.max(screenWidth * 0.035, 14),
  childNameFontSize: Math.max(screenWidth * 0.045, 18),
  inputPaddingHorizontal: Math.max(screenWidth * 0.03, 10),
  messageFontSize: Math.max(screenWidth * 0.032, 13),
};

const debuggerHost =
  Constants?.expoConfig?.hostUri ||
  Constants?.manifest?.debuggerHost;

const localIP = debuggerHost?.split(":")[0] || "192.168.1.101";
const BASE_URL = `http://${localIP}:5008`;

export default function Messenger() {
  const { session } = useSession();
  const params = useLocalSearchParams();

  const parentId = Number(session?.parent?.idp);

  const [childId, setChildId] = useState(null);
  const [childName, setChildName] = useState("Emily");
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');

  const socketRef = useRef(null);
  const scrollViewRef = useRef(null);

  const normalizeId = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  };

  const normalizeType = (value) => {
    if (typeof value !== "string") return "";
    const lowered = value.trim().toLowerCase();
    if (lowered === "parent" || lowered === "child") return lowered;
    return "";
  };

  const loadSelectedChild = useCallback(async () => {
    try {
      const storedChild = await AsyncStorage.getItem(SELECTED_CHILD_KEY);

      if (storedChild) {
        const parsedChild = JSON.parse(storedChild);

        const storedId = Number(parsedChild?.id || parsedChild?.raw?.idenf || parsedChild?.raw?.id);
        const storedName =
          parsedChild?.name ||
          `${parsedChild?.raw?.nom ?? ""} ${parsedChild?.raw?.prenom ?? ""}`.trim() ||
          "Emily";

        if (storedId) {
          setChildId(storedId);
          setChildName(storedName);
          return;
        }
      }

      const routeChildId = Number(params?.idenf);
      const routeChildName =
        params?.childName ||
        params?.prenom ||
        params?.name ||
        "Emily";

      if (routeChildId) {
        setChildId(routeChildId);
        setChildName(routeChildName);
      } else {
        setChildId(null);
        setChildName("Emily");
      }
    } catch (error) {
      console.log("Error loading selected child:", error);
      setChildId(null);
      setChildName("Emily");
    }
  }, [params]);

  useFocusEffect(
    useCallback(() => {
      loadSelectedChild();
    }, [loadSelectedChild])
  );

  const isCurrentThread = (msg) => {
    const senderId = normalizeId(msg?.sender_id);
    const receiverId = normalizeId(msg?.receiver_id);
    const senderType = normalizeType(msg?.sender_type);
    const receiverType = normalizeType(msg?.receiver_type);

    if (!parentId || !childId) return false;

    return (
      (
        senderId === parentId &&
        senderType === "parent" &&
        receiverId === childId &&
        receiverType === "child"
      ) ||
      (
        senderId === childId &&
        senderType === "child" &&
        receiverId === parentId &&
        receiverType === "parent"
      )
    );
  };

  const appendMessage = (msg) => {
    if (!msg || !isCurrentThread(msg)) return;

    setMessages((prev) => {
      const exists = prev.some((item) => item.idmess === msg.idmess);
      if (exists) return prev;
      return [...prev, msg];
    });
  };

  const formatTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getMessages = async () => {
    try {
      if (!parentId || !childId) return;

      const res = await axiosInstance.get(`/messengers/parentmessage/${parentId}/${childId}`);
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Error fetching messages", err?.response?.data || err?.message || err);
    }
  };

  useEffect(() => {
    if (!parentId) return;

    socketRef.current = io(BASE_URL, {
      transports: ["websocket"],
    });

    socketRef.current.emit("join", {
      userId: parentId,
      userType: "parent",
    });

    socketRef.current.on("receiveMessage", (incomingMessage) => {
      appendMessage(incomingMessage);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [parentId, childId]);

  useEffect(() => {
    getMessages();
  }, [parentId, childId]);

  const handleSendMessage = () => {
    const text = newMessage.trim();
    if (!text || !parentId || !childId || !socketRef.current) return;

    socketRef.current.emit("sendMessage", {
      sender_id: parentId,
      sender_type: "parent",
      receiver_id: childId,
      receiver_type: "child",
      message: text,
    });

    setNewMessage('');
  };

  const isParentMessage = (message) => {
    return normalizeType(message?.sender_type) === "parent";
  };

  return (
    <View style={Styles.container}>
      <View style={Styles.navbarContainer}>
        <NavBar />
      </View>

      <View style={Styles.profileCard}>
        <TouchableOpacity style={Styles.backButton}>
          <Link href="./ControllePage">
            <Ionicons name="arrow-back" size={responsive.backButtonSize} color="#FFFFFF" />
          </Link>
        </TouchableOpacity>

        <Text style={Styles.childName}>{childName}</Text>
      </View>

      <Image
        source={require('../../../assets/images/ligneOneMessenger.png')}
        style={Styles.topLeftImage}
      />

      <Image
        source={require('../../../assets/images/ligneTwoMessenger.png')}
        style={Styles.topRightImage}
      />

      <View style={Styles.messagesContainer}>
        <ScrollView
          ref={scrollViewRef}
          style={Styles.messagesScrollView}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={Styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((message, index) => {
            const isMyMessage = isParentMessage(message);

            return (
              <View
                key={`${message.idmess}-${index}`}
                style={[
                  Styles.messageBubble,
                  isMyMessage ? Styles.myMessage : Styles.receivedMessage
                ]}
              >
                <Image
                  source={
                    isMyMessage
                      ? require('../../../assets/images/parentImage.png')
                      : require('../../../assets/images/childPicture.png')
                  }
                  style={Styles.messageProfile}
                />

                <View
                  style={[
                    Styles.messageContent,
                    isMyMessage ? Styles.myMessageContent : Styles.receivedMessageContent
                  ]}
                >
                  <Text
                    style={[
                      Styles.messageText,
                      isMyMessage ? Styles.myMessageText : Styles.receivedMessageText
                    ]}
                  >
                    {message.message}
                  </Text>

                  <Text
                    style={[
                      Styles.messageTime,
                      isMyMessage ? Styles.myMessageTime : Styles.receivedMessageTime
                    ]}
                  >
                    {formatTime(message.message_time)}
                  </Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>

      <View style={Styles.bottomCard}>
        <View style={Styles.inputRow}>
          <View style={Styles.inputWrapper}>
            <TextInput
              style={Styles.textInput}
              placeholder="Dire quelque chose ..."
              placeholderTextColor="#919191"
              value={newMessage}
              onChangeText={setNewMessage}
              onSubmitEditing={handleSendMessage}
            />
          </View>

          <TouchableOpacity style={Styles.sendButton} onPress={handleSendMessage}>
            <Image
              source={require('../../../assets/images/ButtonSend.png')}
              style={Styles.sendButtonIcon}
            />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const Styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3B39C',

  },
  navbarContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 5,
  },
  profileCard: {
    position: 'absolute',
    top: responsive.profileCardTop,
    left: 0,
    right: 0,
    height: responsive.profileCardHeight,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Math.max(screenWidth * 0.04, scaleSize(15)),
    zIndex: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 4,
  },
  backButton: {
    backgroundColor: '#EF7E56',
    justifyContent: 'center',
    alignItems: 'center',
    width: Math.max(screenWidth * 0.09, scaleSize(40)),
    height: Math.max(screenWidth * 0.09, scaleSize(40)),
    borderRadius: Math.max(screenWidth * 0.045, scaleSize(20)),
    marginRight: Math.max(screenWidth * 0.03, scaleSize(12)),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 4,
  },
  childName: {
    fontFamily: 'Poppins',
    fontSize: responsive.childNameFontSize,
    fontWeight: 'bold',
    color: '#000000',
    flex: 1,
  },
  topLeftImage: {
    position: 'absolute',
    top: responsive.imageTop,
    left: Math.max(screenWidth * 0.1, scaleSize(10)),
    width: responsive.imageWidth,
    height: responsive.imageHeight,
    resizeMode: 'contain',
    zIndex: 0,
  },
  topRightImage: {
    position: 'absolute',
    top: responsive.rightImageTop,
    right: responsive.rightImageRight,
    width: responsive.imageWidth,
    height: responsive.rightImageHeight,
    resizeMode: 'contain',
    zIndex: 0,
  },
  messagesContainer: {
    position: 'absolute',
    top: responsive.messageAreaTop,
    bottom: responsive.messageAreaBottom,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  messagesScrollView: {
    flex: 1,
    paddingHorizontal: Math.max(screenWidth * 0.04, scaleSize(15)),
  },
  messagesContent: {
    paddingBottom: Math.max(screenHeight * 0.02, scaleSize(15)),
  },

  messageBubble: {
    flexDirection: 'row',
    marginBottom: Math.max(screenHeight * 0.015, scaleSize(12)),
    maxWidth: '85%',
    alignItems: 'flex-end',
  },

  myMessage: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
  },

  receivedMessage: {
    alignSelf: 'flex-end',
    flexDirection: 'row-reverse',
  },

  messageProfile: {
    width: responsive.messageProfileSize,
    height: responsive.messageProfileSize,
    borderRadius: responsive.messageProfileSize / 2,
    marginHorizontal: Math.max(screenWidth * 0.02, scaleSize(8)),
  },

  messageContent: {
    borderRadius: scaleSize(18),
    paddingHorizontal: Math.max(screenWidth * 0.03, scaleSize(12)),
    paddingVertical: Math.max(screenHeight * 0.01, scaleSize(8)),
    maxWidth: '80%',
  },

  myMessageContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 0,
  },

  receivedMessageContent: {
    backgroundColor: '#EF7E56',
    borderTopRightRadius: 0,
  },

  messageText: {
    fontFamily: 'Poppins',
    fontSize: responsive.messageFontSize,
    lineHeight: Math.max(screenHeight * 0.02, scaleSize(18)),
  },

  myMessageText: {
    color: '#000000',
  },

  receivedMessageText: {
    color: '#FFFFFF',
  },

  messageTime: {
    fontFamily: 'Poppins',
    fontSize: responsive.messageFontSize * 0.8,
    marginTop: Math.max(screenHeight * 0.005, scaleSize(4)),
    opacity: 0.7,
  },

  myMessageTime: {
    color: '#666666',
    textAlign: 'right',
  },

  receivedMessageTime: {
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'left',
  },

  bottomCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: scaleSize(20),
    borderTopRightRadius: scaleSize(20),
    paddingHorizontal: Math.max(screenWidth * 0.04, scaleSize(15)),
    paddingVertical: responsive.cardPaddingVertical,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -scaleSize(3),
    },
    shadowOpacity: 0.1,
    shadowRadius: scaleSize(5),
    elevation: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 50,
  },
  inputWrapper: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderRadius: scaleSize(25),
    paddingHorizontal: Math.max(screenWidth * 0.035, scaleSize(12)),
    paddingVertical: responsive.inputPaddingVertical,
    marginRight: Math.max(screenWidth * 0.02, scaleSize(8)),
  },
  textInput: {
    fontFamily: 'Poppins',
    fontSize: responsive.fontSize,
    color: '#000000',
    paddingVertical: Math.max(screenHeight * 0.008, scaleSize(6)),
    paddingHorizontal: responsive.inputPaddingHorizontal,
    minHeight: Math.max(screenHeight * 0.04, scaleSize(30)),
  },
  sendButton: {
    backgroundColor: '#ffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Math.max(screenWidth * 0.02, scaleSize(8)),
    borderRadius: scaleSize(400),
    minWidth: responsive.buttonSize,
    minHeight: responsive.buttonSize,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: scaleSize(2),
    },
    shadowOpacity: 0.2,
    shadowRadius: scaleSize(3),
    elevation: 4,
  },
  sendButtonIcon: {
    width: responsive.iconSize,
    height: responsive.iconSize,
    resizeMode: 'contain',
  },
});