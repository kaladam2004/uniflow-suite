import { describe, it, expect } from 'vitest';
import { matchesWakeWord } from '@/hooks/useWakeWord';

describe('matchesWakeWord', () => {
  it('detects english + phonetic variants', () => {
    for (const p of ['Hey UMS', 'hey ums please', 'hey rooms', 'hey ooms', 'Hey Umc']) {
      expect(matchesWakeWord(p)).toBe(true);
    }
  });

  it('detects cyrillic tajik/russian variants', () => {
    for (const p of ['Эй умс', 'Привет УМС', 'Салом умс', 'хей юмс']) {
      expect(matchesWakeWord(p)).toBe(true);
    }
  });

  it('detects a standalone product name utterance', () => {
    expect(matchesWakeWord('умс')).toBe(true);
    expect(matchesWakeWord('UMS')).toBe(true);
  });

  it('ignores ordinary conversation', () => {
    for (const p of [
      'сегодня хорошая погода',
      'мне нужно посмотреть расписание группы',
      'hey there how are you',
      'ман ба донишгоҳ меравам',
      'the room is empty',
    ]) {
      expect(matchesWakeWord(p)).toBe(false);
    }
  });
});
