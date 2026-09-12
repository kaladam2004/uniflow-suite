import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Sparkles, MessageSquare, X, BrainCircuit, Zap, Mic, MicOff } from 'lucide-react';
import { useWakeWord } from '@/hooks/useWakeWord';
import { useVoiceCommands } from '@/hooks/useVoiceCommands';
import { MultilingualChat } from './MultilingualChat';
import { KnowledgeAI } from './KnowledgeAI';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

/** Persists whether the user has opted in to background "Ҳей UMS" listening,
 *  so it survives navigation/reload instead of silently resetting every time. */
const LISTENING_PREF_KEY = 'smartums:voice-listening-enabled';

export const UnifiedAISystem: React.FC = () => {
  const { user, activeRole, primaryRole, profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'assistant'>('chat');
  /** Bumped every time the chat is opened by voice, so it starts recording. */
  const [autoRecordSignal, setAutoRecordSignal] = useState(0);
  const [voicePrefEnabled] = useState(() => {
    try {
      return localStorage.getItem(LISTENING_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });

  const openChatByVoice = () => {
    setActiveTab('chat');
    setIsOpen(true);
    setAutoRecordSignal((n) => n + 1);
  };

  const { runVoiceCommand } = useVoiceCommands({
    onEmptyCommand: () =>
      toast.info('Фармонро гӯед', {
        description: 'Масалан: «Ҳей UMS, саҳифаи корбаронро кушо».',
      }),
  });

  const { isListening, isSupported, startListening, stopListening } = useWakeWord({
    onWakeWordDetected: openChatByVoice,
    onVoiceCommand: (command) => void runVoiceCommand(command),
    // Was hardcoded to false, so background listening reset on every
    // navigation/reload with no way to re-enable it without first opening
    // the panel — which is exactly the hands-free step this feature exists
    // to skip. Now resumes automatically if the user turned it on before.
    autoStart: voicePrefEnabled,
    onPermissionDenied: () => {
      try {
        localStorage.setItem(LISTENING_PREF_KEY, '0');
      } catch {
        /* ignore */
      }
      toast.error('Рухсати микрофон лозим аст', {
        description: 'Барои фаъол кардани фармони овозӣ ба микрофон иҷозат диҳед.',
      });
    },
  });

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
      try {
        localStorage.setItem(LISTENING_PREF_KEY, '0');
      } catch {
        /* ignore */
      }
    } else {
      startListening();
      try {
        localStorage.setItem(LISTENING_PREF_KEY, '1');
      } catch {
        /* ignore */
      }
    }
  };


  if (!user) return null;

  const userRole = activeRole ?? primaryRole ?? 'student';

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-8 sm:right-8 flex flex-col items-end pointer-events-none">
      <AnimatePresence mode="wait">
        {isOpen && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 24, scale: 0.92, transformOrigin: "bottom right" }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="mb-4 flex flex-col overflow-hidden rounded-2xl sm:rounded-3xl shadow-[0_20px_60px_-12px_rgba(0,0,0,0.4)] border border-white/20 pointer-events-auto"
            style={{
              width: 'min(480px, calc(100vw - 2rem))',
              height: 'min(680px, calc(100dvh - 8rem))',
              background: 'hsl(220 25% 98%)',
            }}
          >
            {/* ── Header ── */}
            <div
              className="relative flex-shrink-0 overflow-hidden px-5 py-4"
              style={{
                background: 'linear-gradient(135deg, hsl(240 60% 14%) 0%, hsl(262 70% 20%) 50%, hsl(240 65% 16%) 100%)',
              }}
            >
              {/* Glow orbs */}
              <div className="pointer-events-none absolute -top-8 -right-8 h-32 w-32 rounded-full opacity-30 blur-3xl" style={{ background: 'hsl(262 83% 58%)' }} />
              <div className="pointer-events-none absolute -bottom-4 -left-4 h-20 w-20 rounded-full opacity-20 blur-2xl" style={{ background: 'hsl(187 92% 55%)' }} />

              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  {/* AI Avatar */}
                  <div className="relative">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-2xl shadow-lg"
                      style={{ background: 'linear-gradient(135deg, hsl(262 83% 58%), hsl(240 80% 55%))' }}
                    >
                      <BrainCircuit className="h-5 w-5 text-white" />
                    </div>
                    {/* Online dot */}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                      <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400 border-2 border-[hsl(240_60%_14%)]" />
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[15px] font-black text-white leading-none tracking-tight">Smart UMS AI</h3>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white/60">Beta</span>
                    </div>
                    <p className="mt-1 text-[11px] text-white/50 font-medium">Ёрдамчии зеҳнӣ • Ҳамеша дастрас</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isSupported && (
                    <button
                      onClick={handleToggleListening}
                      title={isListening ? "Овози худро хомӯш кардан" : "Бо гуфтани 'Ҳей UMS' фаъол кунед"}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-xl transition-all",
                        isListening
                          ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                          : "bg-white/8 text-white/60 hover:bg-white/15 hover:text-white"
                      )}
                    >
                      {isListening ? <Mic className="h-4 w-4 animate-pulse" /> : <MicOff className="h-4 w-4" />}
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/8 text-white/60 transition-all hover:bg-white/15 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Tab selector */}
              <div className="relative mt-4 flex gap-1 rounded-xl bg-white/8 p-1">
                {(['chat', 'assistant'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      'relative flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-[12px] font-bold transition-all duration-200',
                      activeTab === tab
                        ? 'text-white'
                        : 'text-white/40 hover:text-white/70',
                    )}
                  >
                    {activeTab === tab && (
                      <motion.div
                        layoutId="tab-bg"
                        className="absolute inset-0 rounded-lg"
                        style={{ background: 'linear-gradient(135deg, hsl(262 83% 52%), hsl(240 75% 55%))' }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative flex items-center gap-1.5">
                      {tab === 'chat' ? <MessageSquare className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {tab === 'chat' ? 'AI Чат' : 'AI Ёрдамчӣ'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* ── Content ── */}
            <div className="min-h-0 flex-1 overflow-hidden">
              {activeTab === 'chat' ? (
                <MultilingualChat
                  supabase={supabase}
                  userId={user.id}
                  userRole={userRole}
                  userInitials={
                    [profile?.first_name?.[0], profile?.last_name?.[0]].filter(Boolean).join('').toUpperCase() || 'U'
                  }
                  autoRecordSignal={autoRecordSignal}
                  onAutoRecordConsumed={() => setAutoRecordSignal(0)}
                />

              ) : (
                <KnowledgeAI embedded />
              )}
            </div>

            {/* ── Footer ── */}
            <div className="flex-shrink-0 border-t border-slate-200/60 bg-slate-50/50 px-4 py-2 text-center backdrop-blur-sm">
              <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-400">
                AI хато карда метавонад · Натиҷаҳоро санҷед
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* ── Listening toggle — reachable without opening the panel, since the
             whole point of "Ҳей UMS" is not having to click the FAB first. ── */}
      {isSupported && !isOpen && (
        <button
          onClick={handleToggleListening}
          title={isListening ? "Овози худро хомӯш кардан" : "Бо гуфтани 'Ҳей UMS' фаъол кунед"}
          className={cn(
            "pointer-events-auto absolute bottom-[78px] right-0 flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 shadow-lg transition-colors",
            isListening
              ? "border-emerald-200 bg-white hover:bg-emerald-50"
              : "border-slate-200 bg-white/90 hover:bg-white"
          )}
        >
          {isListening ? (
            <>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span className="text-[11px] font-bold text-emerald-700">Гӯш карда истодааст…</span>
            </>
          ) : (
            <>
              <MicOff className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-[11px] font-bold text-slate-500">Бо овоз фаъол кунед</span>
            </>
          )}
        </button>
      )}

      {/* ── FAB Wrapper ── */}
      <div className="relative shrink-0 flex items-center justify-center">
        {/* ── Online Aura (Behind Button) ── */}
        {!isOpen && (
          <div className="absolute inset-0 flex items-center justify-center -z-10 pointer-events-none">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute h-[60px] w-[60px] sm:h-[70px] sm:w-[70px] rounded-full bg-emerald-400"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 1.75], opacity: [0, 0.15, 0] }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  repeatType: "loop",
                  delay: i * 1.33,
                  ease: "easeOut",
                }}
              />
            ))}
          </div>
        )}

        {/* ── FAB Button ── */}
        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen((v) => !v)}
          className="relative flex h-[60px] w-[60px] sm:h-[70px] sm:w-[70px] items-center justify-center overflow-hidden rounded-full shadow-2xl transition-colors duration-300 pointer-events-auto shrink-0 z-50"
          style={{
            background: isOpen
              ? 'hsl(350 90% 56%)'
              : 'transparent',
            boxShadow: isOpen
              ? '0 8px 32px hsl(350 90% 56% / 0.45)'
              : 'none',
          }}
        >
          <AnimatePresence mode="wait">
            {isOpen ? (
              <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                <X className="h-5 w-5 text-white" />
              </motion.span>
            ) : (
              <motion.span key="s" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.2 }} className="absolute inset-0">
                <img src="/ai.png" alt="AI" className="h-full w-full object-cover" />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
    </div>
  );
};

export default UnifiedAISystem;
