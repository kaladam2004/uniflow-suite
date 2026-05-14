import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Sparkles, MessageSquare, X, BrainCircuit, Zap } from 'lucide-react';
import { MultilingualChat } from './MultilingualChat';
import { KnowledgeAI } from './KnowledgeAI';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export const UnifiedAISystem: React.FC = () => {
  const { user, roles, profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'assistant'>('chat');

  if (!user) return null;

  const userRole = roles[0]?.role || 'student';

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <AnimatePresence mode="wait">
        {isOpen && (
          <motion.div
            key="panel"
            initial={{ opacity: 0, y: 24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className="mb-4 flex flex-col overflow-hidden rounded-2xl shadow-[0_32px_80px_-12px_rgba(0,0,0,0.35)] border border-white/10"
            style={{
              width: 'min(480px, calc(100vw - 2rem))',
              height: 'min(680px, calc(100dvh - 7rem))',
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

                <button
                  onClick={() => setIsOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/8 text-white/60 transition-all hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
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
                />
              ) : (
                <KnowledgeAI embedded />
              )}
            </div>

            {/* ── Footer ── */}
            <div className="flex-shrink-0 border-t border-slate-200/60 bg-slate-50 px-5 py-2 text-center">
              <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-slate-400">
                AI хато карда метавонад · Натиҷаҳоро тасдиқ кунед
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── FAB Button ── */}
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setIsOpen((v) => !v)}
        className="relative flex items-center gap-2.5 overflow-hidden rounded-full px-5 h-14 shadow-2xl transition-colors duration-300"
        style={{
          background: isOpen
            ? 'hsl(350 90% 56%)'
            : 'linear-gradient(135deg, hsl(240 60% 18%), hsl(262 70% 28%))',
          boxShadow: isOpen
            ? '0 8px 32px hsl(350 90% 56% / 0.45)'
            : '0 8px 32px hsl(262 83% 58% / 0.4)',
        }}
      >
        {/* Shimmer */}
        {!isOpen && (
          <span className="pointer-events-none absolute inset-0 -translate-x-full animate-[ng-shimmer_2.5s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        )}

        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.span key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
              <X className="h-5 w-5 text-white" />
            </motion.span>
          ) : (
            <motion.span key="s" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.2 }}>
              <Sparkles className="h-5 w-5 text-white" />
            </motion.span>
          )}
        </AnimatePresence>

        {!isOpen && (
          <span className="text-[13px] font-black text-white tracking-tight">AI Ёрдамчӣ</span>
        )}

        {/* Online indicator */}
        {!isOpen && (
          <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
            <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-white" />
          </span>
        )}
      </motion.button>
    </div>
  );
};

export default UnifiedAISystem;
