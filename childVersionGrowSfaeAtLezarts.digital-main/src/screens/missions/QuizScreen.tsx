import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { quizSelectionsToLetters } from '../../missions/games/gameLogic';
import { resolveQuizQuestions } from '../../missions/games/quizBank';
import type { GameProps } from './gameTypes';

export function QuizScreen({ metadata, onComplete }: GameProps): React.JSX.Element {
  const questions = useMemo(() => resolveQuizQuestions(metadata), [metadata]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);

  const question = questions[current];

  const choose = (optionIndex: number) => {
    const next = [...answers, optionIndex];
    setAnswers(next);
    if (current + 1 >= questions.length) {
      onComplete({ answers: quizSelectionsToLetters(next) });
    } else {
      setCurrent((c) => c + 1);
    }
  };

  if (!question) {
    return <Text style={styles.sub}>No questions available.</Text>;
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.progress}>
        Question {current + 1} / {questions.length}
      </Text>
      <Text style={styles.question}>{question.text}</Text>
      <View style={styles.options}>
        {question.options.map((opt, i) => (
          <Pressable
            key={i}
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
            onPress={() => choose(i)}>
            <View style={styles.optionLetterWrap}>
              <Text style={styles.optionLetter}>{String.fromCharCode(65 + i)}</Text>
            </View>
            <Text style={styles.optionText}>{opt}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  progress: { color: '#94A3B8', textAlign: 'center' },
  sub: { color: '#CBD5E1', textAlign: 'center' },
  question: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 16,
    textAlign: 'center',
  },
  options: { marginTop: 24 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#243042',
  },
  optionPressed: {
    borderColor: '#EF7E56',
    backgroundColor: 'rgba(239,126,86,0.12)',
  },
  optionLetterWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(239,126,86,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionLetter: {
    color: '#EF7E56',
    fontSize: 16,
    fontWeight: '800',
  },
  optionText: { color: '#E2E8F0', fontSize: 16, flex: 1 },
});
