import React, { useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DrawerActions } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../App';
import { useTranslation } from "react-i18next";

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

type Player = 'X' | 'O';
type Cell = Player | null;

export default function Home({ navigation }: Props) {
  const [primaryButtonScale, setPrimaryButtonScale] = useState(1);
  const handlePrimaryPressIn = () => setPrimaryButtonScale(1.03);
  const handlePrimaryPressOut = () => setPrimaryButtonScale(1);
  const { t } = useTranslation();

  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [winner, setWinner] = useState<Player | 'Draw' | null>(null);

  const child: Player = 'X';
  const app: Player = 'O';

  const thinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (thinkTimer.current) clearTimeout(thinkTimer.current);
    };
  }, []);

  const checkWinner = (b: Cell[]) => {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ] as const;

    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    }
    if (b.every(x => x !== null)) return 'Draw';
    return null;
  };

  const getEmptyIndexes = (b: Cell[]) => {
    const arr: number[] = [];
    b.forEach((v, i) => {
      if (!v) arr.push(i);
    });
    return arr;
  };

  const pickAiMove = (b: Cell[]) => {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ] as const;

    const empties = getEmptyIndexes(b);

    const tryComplete = (p: Player) => {
      for (const [a, c, d] of lines) {
        const line = [a, c, d];
        const vals = line.map(i => b[i]);
        const countP = vals.filter(v => v === p).length;
        const countEmpty = vals.filter(v => v === null).length;
        if (countP === 2 && countEmpty === 1) {
          const emptyIdx = line.find(i => b[i] === null);
          if (emptyIdx !== undefined) return emptyIdx;
        }
      }
      return null as number | null;
    };

    const winMove = tryComplete(app);
    if (winMove !== null) return winMove;

    const blockMove = tryComplete(child);
    if (blockMove !== null) return blockMove;

    if (b[4] === null) return 4;

    const corners = [0, 2, 6, 8].filter(i => b[i] === null);
    if (corners.length) return corners[Math.floor(Math.random() * corners.length)];

    return empties[Math.floor(Math.random() * empties.length)];
  };

  const applyMove = (idx: number, player: Player) => {
    setBoard(prev => {
      if (prev[idx] || winner) return prev;

      const next = [...prev];
      next[idx] = player;

      const res = checkWinner(next);
      if (res) setWinner(res);

      return next;
    });
  };

  const onPressCell = (idx: number) => {
    if (winner) return;
    if (board[idx]) return;

    const next = [...board];
    next[idx] = child;

    const resAfterChild = checkWinner(next);
    setBoard(next);

    if (resAfterChild) {
      setWinner(resAfterChild);
      return;
    }

    if (thinkTimer.current) clearTimeout(thinkTimer.current);
    thinkTimer.current = setTimeout(() => {
      setBoard(prev => {
        const resNow = checkWinner(prev);
        if (resNow) {
          setWinner(resNow);
          return prev;
        }

        const empties = getEmptyIndexes(prev);
        if (!empties.length) {
          setWinner('Draw');
          return prev;
        }

        const aiIdx = pickAiMove(prev);
        if (prev[aiIdx]) return prev;

        const next2 = [...prev];
        next2[aiIdx] = app;

        const resAfterApp = checkWinner(next2);
        if (resAfterApp) setWinner(resAfterApp);

        return next2;
      });
    }, 220);
  };

  const resetGame = () => {
    if (thinkTimer.current) clearTimeout(thinkTimer.current);
    thinkTimer.current = null;
    setBoard(Array(9).fill(null));
    setWinner(null);
  };

  const statusText =
    winner === 'Draw'
      ? t("screens.Home.game.statusDraw")
      : winner === child
      ? t("screens.Home.game.statusWin")
      : winner === app
      ? t("screens.Home.game.statusLose")
      : t("screens.Home.game.statusTurn");

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        {/* BACKGROUND LINES */}
        <Image
          source={require('../../assets/images/ligneOneMessenger.png')}
          style={styles.lineLeft}
        />
        <Image
          source={require('../../assets/images/lignerightSecondeWelcome.png')}
          style={styles.lineRight}
        />

        {/* BURGER BUTTON */}
        <TouchableOpacity
          style={styles.burgerButton}
          activeOpacity={0.8}
          onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
        >
          <Text style={styles.burgerText}>☰</Text>
        </TouchableOpacity>

        {/* IMAGE ON TOP */}
        <View style={styles.imageWrapper}>
          <Image source={require('../../assets/images/HomePicture.png')} style={styles.logo} />
        </View>

        {/* CARD AT BOTTOM */}
        <View style={styles.cardWrapper}>
          <View style={styles.card}>
            <Text style={styles.title}>{t("screens.Home.title")}</Text>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.zoneBox}>
                <Text style={styles.zoneTitle}>{t("screens.Home.game.title")}</Text>

                <View style={styles.xoHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniLabel}>{statusText}</Text>
                    <Text style={styles.miniSub}>{t("screens.Home.game.players")}</Text>
                  </View>

                  <TouchableOpacity style={styles.copyBtn} activeOpacity={0.85} onPress={resetGame}>
                    <Text style={styles.copyBtnText}>{t("screens.Home.game.reset")}</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.xoGrid}>
                  {board.map((cell, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.xoCell,
                        cell === 'X' ? styles.xoCellX : null,
                        cell === 'O' ? styles.xoCellO : null,
                      ]}
                      activeOpacity={0.85}
                      onPress={() => onPressCell(idx)}
                    >
                      <Text
                        style={[
                          styles.xoCellText,
                          cell === 'X' ? styles.xoTextX : null,
                          cell === 'O' ? styles.xoTextO : null,
                        ]}
                      >
                        {cell ?? ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.actionsBox}>
                <TouchableOpacity
                  style={[styles.actionCard, { transform: [{ scale: primaryButtonScale }] }]}
                  onPressIn={handlePrimaryPressIn}
                  onPressOut={handlePrimaryPressOut}
                  onPress={() => navigation.navigate('TodoList')}
                  activeOpacity={0.9}
                >
                  <View style={styles.actionLeft}>
                    <View style={styles.actionIconCircle}>
                      <Text style={styles.actionIcon}>📚</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.actionTitle}>{t("screens.Home.actions.homework.title")}</Text>
                      <Text style={styles.actionDesc}>{t("screens.Home.actions.homework.desc")}</Text>
                    </View>
                  </View>

                  <View style={styles.actionArrow}>
                    <Text style={styles.actionArrowText}>›</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionCard}
                  onPress={() => navigation.navigate('Getgift')}
                  activeOpacity={0.9}
                >
                  <View style={styles.actionLeft}>
                    <View style={styles.actionIconCircle}>
                      <Text style={styles.actionIcon}>🎁</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.actionTitle}>{t("screens.Home.actions.gift.title")}</Text>
                      <Text style={styles.actionDesc}>{t("screens.Home.actions.gift.desc")}</Text>
                    </View>
                  </View>

                  <View style={styles.actionArrow}>
                    <Text style={styles.actionArrowText}>›</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionCard}
                  onPress={() => navigation.navigate('Messenger')}
                  activeOpacity={0.9}
                >
                  <View style={styles.actionLeft}>
                    <View style={styles.actionIconCircle}>
                      <Text style={styles.actionIcon}>💬</Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={styles.actionTitle}>{t("screens.Home.actions.chat.title")}</Text>
                      <Text style={styles.actionDesc}>{t("screens.Home.actions.chat.desc")}</Text>
                    </View>
                  </View>

                  <View style={styles.actionArrow}>
                    <Text style={styles.actionArrowText}>›</Text>
                  </View>
                </TouchableOpacity>
              </View>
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

  burgerButton: {
    position: 'absolute',
    left: 10,
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
    elevation: 9999,
  },

  burgerText: {
    color: '#000000',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 40,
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
    marginTop: -60,
    alignItems: 'center',
  },

  logo: {
    width: Math.min(screenWidth * 0.75, 420),
    height: 420,
    resizeMode: 'contain',
  },

  cardWrapper: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: -30,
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
  },

  listContent: {
    paddingBottom: 18,
    gap: 12,
  },

  zoneBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 18,
    padding: 14,
  },

  zoneTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#6FA3D9',
    marginBottom: 10,
    textAlign: 'center',
  },

  miniLabel: {
    fontSize: 13,
    fontWeight: '900',
    color: '#222',
  },

  miniSub: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
  },

  xoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },

  xoGrid: {
    width: 186,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'space-between',
  },

  xoCell: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F1F1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  xoCellX: {
    borderColor: '#E04381',
    borderWidth: 2,
  },

  xoCellO: {
    borderColor: '#6FA3D9',
    borderWidth: 2,
  },

  xoCellText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#222',
  },

  xoTextX: {
    color: '#E04381',
  },

  xoTextO: {
    color: '#6FA3D9',
  },

  actionsBox: {
    gap: 12,
  },

  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1F1F1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },

  actionIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionIcon: {
    fontSize: 20,
  },

  actionTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#222',
  },

  actionDesc: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '700',
    color: '#666',
  },

  actionArrow: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: '#ECE378',
    alignItems: 'center',
    justifyContent: 'center',
  },

  actionArrowText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 20,
    marginTop: -2,
  },

  copyBtn: {
    borderColor: '#E04381',
    borderWidth: 2,
    backgroundColor: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
  },

  copyBtnText: {
    color: '#E04381',
    fontWeight: '900',
    fontSize: 12,
  },
});