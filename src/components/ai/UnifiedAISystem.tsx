import React, { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sparkles, MessageSquare, X, BrainCircuit } from 'lucide-react';
import { MultilingualChat } from './MultilingualChat';
import { KnowledgeAI } from './KnowledgeAI';
import { motion, AnimatePresence } from 'framer-motion';

export const UnifiedAISystem: React.FC = () => {
  const { user, roles } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');

  if (!user) return null;

  const userRole = roles[0]?.role || 'student';

  return (
    <div className="fixed bottom-4 right-4 z-50 sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="mb-4 grid h-[min(650px,calc(100dvh-7rem))] w-[min(450px,calc(100vw-2rem))] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl backdrop-blur-xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-secondary/20 bg-secondary p-5 text-secondary-foreground">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-secondary-foreground/15 bg-secondary-foreground/10 p-2 backdrop-blur-md">
                  <BrainCircuit className="h-6 w-6 text-secondary-foreground" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-none">Smart UMS AI</h3>
                  <p className="mt-1 text-xs text-secondary-foreground/80">Ёрдамчии инноватсионии шумо</p>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsOpen(false)}
                className="rounded-full text-secondary-foreground hover:bg-secondary-foreground/10 hover:text-secondary-foreground"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
              <div className="border-b border-border bg-muted/30 px-5 py-3">
                <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl bg-background/70 p-1">
                  <TabsTrigger 
                    value="chat" 
                    className="rounded-lg text-xs font-bold data-[state=active]:bg-card data-[state=active]:shadow-sm"
                  >
                    <MessageSquare className="h-4 w-4 mr-2" /> AI Чат
                  </TabsTrigger>
                  <TabsTrigger 
                    value="assistant" 
                    className="rounded-lg text-xs font-bold data-[state=active]:bg-card data-[state=active]:shadow-sm"
                  >
                    <Sparkles className="h-4 w-4 mr-2" /> AI Ёрдамчӣ
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="chat" className="min-h-0 overflow-hidden m-0 data-[state=inactive]:hidden" forceMount>
                <MultilingualChat 
                   supabase={supabase} 
                   userId={user.id} 
                   userRole={userRole} 
                />
              </TabsContent>

              <TabsContent value="assistant" className="min-h-0 overflow-hidden m-0 data-[state=inactive]:hidden" forceMount>
                <KnowledgeAI embedded />
              </TabsContent>
            </Tabs>

            {/* Footer / Context Note */}
            <div className="border-t border-border bg-muted/30 px-5 py-2.5 text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              AI метавонад хато кунад. Натиҷаҳоро санҷед.
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-3 px-5 h-14 rounded-full shadow-2xl transition-all ${
          isOpen
            ? "bg-secondary text-secondary-foreground"
            : "bg-secondary text-secondary-foreground"
        }`}
      >
        {isOpen ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
        {!isOpen && <span className="font-semibold text-sm">AI Ёрдамчӣ</span>}
        {!isOpen && (
          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-card bg-success" />
        )}
      </motion.button>
    </div>
  );
};

export default UnifiedAISystem;
