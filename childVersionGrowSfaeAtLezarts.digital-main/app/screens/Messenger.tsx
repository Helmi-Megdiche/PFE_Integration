import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  TextInput,
} from 'react-native';
import axios from 'axios';
import { io } from 'socket.io-client';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { useAuth } from '../context/AuthProvider';
import { API_BASE_URL } from '../api/apiConfig';
import { DrawerActions } from '@react-navigation/native';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type ApiMessage = {
  idmess: number;
  sender_id: number;
  sender_type: 'parent' | 'child';
  receiver_id: number;
  receiver_type: 'parent' | 'child';
  message: string;
  message_time: string;
};

type Props = NativeStackScreenProps<RootStackParamList, 'Messenger'>;

export default function Messenger({ navigation }: Props) {
  const { user, isLoading } = useAuth();

  const childId = useMemo(() => {
    const possibleIds = [
      user?.idenf,
      user?.id,
      user?.user?.idenf,
      user?.user?.id,
      user?.enfant?.idenf,
      user?.enfant?.id,
    ];

    for (const value of possibleIds) {
      const parsed = Number(value);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }

    return null;
  }, [user]);

  const token = user?.token;

  const [messages, setMessages] = useState<ApiMessage[]>([]);
  const [input, setInput] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);

  const scrollRef = useRef<ScrollView | null>(null);
  const socketRef = useRef<any>(null);


  const scrollToEnd = () => {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  };

  const formatTime = (value?: string) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isCurrentThread = (msg: ApiMessage, currentParentId: number | null) => {
    if (!currentParentId || !childId) return false;

    return (
      (
        msg.sender_id === childId &&
        msg.sender_type === 'child' &&
        msg.receiver_id === currentParentId &&
        msg.receiver_type === 'parent'
      ) ||
      (
        msg.sender_id === currentParentId &&
        msg.sender_type === 'parent' &&
        msg.receiver_id === childId &&
        msg.receiver_type === 'child'
      )
    );
  };

  const appendMessage = (msg: ApiMessage, currentParentId: number | null) => {
    if (!msg || !isCurrentThread(msg, currentParentId)) return;

    setMessages((prev) => {
      const exists = prev.some((item) => item.idmess === msg.idmess);
      if (exists) return prev;
      return [...prev, msg];
    });
  };

  const getParentIdByEnfantId = async () => {
    try {
      if (!childId || !token) return;

      const res = await axios.get(
        `${API_BASE_URL}/enfants/getParentIdByEnfantId/${childId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setParentId(Number(res.data.parentId));
    } catch (err) {
      console.error('Erreur lors de la récupération de l’ID parent', err);
    }
  };

  const getMessages = async (currentParentId: number) => {
    try {
      if (!childId || !token || !currentParentId) return;

      const res = await axios.get(
        `${API_BASE_URL}/messengers/parentmessage/${currentParentId}/${childId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching messages', err);
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || !parentId || !token || !childId) return;

    const newMsg = {
      sender_id: childId,
      sender_type: 'child',
      receiver_id: parentId,
      receiver_type: 'parent',
      message: text,
    };

    try {
      await axios.post(`${API_BASE_URL}/messengers/send`, newMsg, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setInput('');
    } catch (err) {
      console.error('Error sending message', err);
    }
  };

  useEffect(() => {
    if (!isLoading && childId && token) {
      getParentIdByEnfantId();
    }
  }, [isLoading, childId, token]);

  useEffect(() => {
    if (!childId) return;

    socketRef.current = io(API_BASE_URL, {
      transports: ['websocket'],
    });

    socketRef.current.emit('join', {
      userId: childId,
      userType: 'child',
    });

    socketRef.current.on('receiveMessage', (incomingMessage: ApiMessage) => {
      appendMessage(incomingMessage, parentId);
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [childId, parentId]);

  useEffect(() => {
    if (parentId) {
      getMessages(parentId);
    }
  }, [parentId, childId]);

  const getMessageType = (message: ApiMessage): 'child' | 'parent' => {
    if (message.sender_type === 'child') return 'child';
    return 'parent';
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
            source={require('../../assets/images/MessengerPicture.png')}
            style={styles.logo}
          />
        </View>

        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>Messenger</Text>

            

            <ScrollView
              ref={(ref) => (scrollRef.current = ref)}
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={scrollToEnd}
            >
              {messages.map((m) => {
                const messageType = getMessageType(m);
                const isChildMessage = messageType === 'child';

                return (
                  <View
                    key={m.idmess}
                    style={[
                      styles.messageRow,
                      isChildMessage ? styles.messageRowRight : styles.messageRowLeft,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isChildMessage ? styles.bubbleRight : styles.bubbleLeft,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          isChildMessage ? styles.bubbleTextRight : styles.bubbleTextLeft,
                        ]}
                      >
                        {m.message}
                      </Text>

                      <Text
                        style={[
                          styles.timeText,
                          isChildMessage ? styles.timeTextRight : styles.timeTextLeft,
                        ]}
                      >
                        {formatTime(m.message_time)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.inputBar}>
              <TextInput
                style={styles.input}
                placeholder="Écrire un message..."
                placeholderTextColor="#888"
                value={input}
                onChangeText={setInput}
                multiline
              />

              <TouchableOpacity
                style={styles.sendButton}
                activeOpacity={0.85}
                onPress={sendMessage}
              >
                <Text style={styles.sendButtonText}>Send </Text>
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
    marginBottom: -70,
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
  },

  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 14,
    color: '#EF7E56',
  },


  

  list: {
    flex: 1,
    width: '100%',
  },

  listContent: {
    flexGrow: 1,
    width: '100%',
    paddingBottom: 12,
  },

  messageRow: {
    width: '100%',
    flexDirection: 'row',
    marginBottom: 10,
  },

  messageRowLeft: {
    justifyContent: 'flex-start',
  },

  messageRowRight: {
    justifyContent: 'flex-end',
  },

  bubble: {
    maxWidth: '78%',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 16,
  },

  bubbleLeft: {
    backgroundColor: '#EF7E56',
    borderTopLeftRadius: 6,
  },

  bubbleRight: {
    backgroundColor: '#ECE378',
    borderTopRightRadius: 6,
  },

  bubbleText: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
  },

  bubbleTextLeft: {
    color: '#FFFFFF',
  },

  bubbleTextRight: {
    color: '#E04381',
  },

  timeText: {
    marginTop: 6,
    fontSize: 10,
    fontWeight: '700',
    alignSelf: 'flex-end',
  },

  timeTextLeft: {
    color: 'rgba(255,255,255,0.85)',
  },

  timeTextRight: {
    color: '#777',
  },

  inputBar: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-end',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F1F1',
    marginBottom: 40,
  },

  input: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    color: '#000',
    fontSize: 14,
    fontWeight: '700',
    maxHeight: 90,
  },

  sendButton: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendButtonText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
  },
});