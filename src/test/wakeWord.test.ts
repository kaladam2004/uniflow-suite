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

import { classifyUtterance } from '@/hooks/useWakeWord';

describe('classifyUtterance', () => {
  it('privet ums opens the chat', () => {
    expect(classifyUtterance('Привет UMS')).toEqual({ type: 'chat' });
  });

  it('privet ums with a command executes the command instead of opening chat', () => {
    expect(classifyUtterance('Привет UMS открой пользователей')).toEqual({
      type: 'command',
      text: 'открой пользователей',
    });
  });

  it('hey ums + command returns the command text', () => {
    const r = classifyUtterance('Ҳей UMS, саҳифаи корбаронро кушо');
    expect(r?.type).toBe('command');
    expect((r as { text: string }).text.toLowerCase()).toContain('корбарон');
  });

  it('bare hey ums is an empty command, not a chat open', () => {
    expect(classifyUtterance('hey ums')).toEqual({ type: 'command', text: '' });
  });

  it('ordinary speech is ignored', () => {
    expect(classifyUtterance('имрӯз ҳаво хуб аст')).toBeNull();
  });
});
