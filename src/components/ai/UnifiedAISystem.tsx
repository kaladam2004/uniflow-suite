import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bot, Sparkles, MessageSquare, X, ChevronUp, BrainCircuit } from 'lucide-react';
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
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="mb-4 w-[450px] h-[650px] shadow-2xl rounded-[32px] overflow-hidden border border-white/20 bg-white/80 backdrop-blur-xl flex flex-col"
          >
            {/* Header */}
            <div className="p-6 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] text-white flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-xl backdrop-blur-md">
                  <BrainCircuit className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-lg leading-none">Smart UMS AI</h3>
                  <p className="text-xs text-blue-100 opacity-80 mt-1">Ёрдамчии инноватсионии шумо</p>
                </div>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsOpen(false)}
                className="hover:bg-white/10 text-white rounded-full"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
              <div className="bg-white/50 px-6 pt-4 border-b border-gray-100">
                <TabsList className="grid w-full grid-cols-2 bg-gray-100/50 rounded-2xl h-12 p-1">
                  <TabsTrigger 
                    value="chat" 
                    className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm text-xs font-bold"
                  >
                    <MessageSquare className="h-4 w-4 mr-2" /> AI Чат
                  </TabsTrigger>
                  <TabsTrigger 
                    value="assistant" 
                    className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm text-xs font-bold"
                  >
                    <Sparkles className="h-4 w-4 mr-2" /> AI Ёрдамчӣ
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="chat" className="flex-1 min-h-0 overflow-hidden m-0 data-[state=inactive]:hidden" forceMount>
                <MultilingualChat 
                   supabase={supabase} 
                   userId={user.id} 
                   userRole={userRole} 
                />
              </TabsContent>

              <TabsContent value="assistant" className="flex-1 min-h-0 overflow-hidden m-0">
                <KnowledgeAI embedded />
              </TabsContent>
            </Tabs>

            {/* Footer / Context Note */}
            <div className="px-6 py-3 bg-gray-50/50 border-t border-gray-100 text-[10px] text-gray-400 text-center uppercase tracking-widest font-bold">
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
            ? "bg-gray-900 text-white"
            : "bg-gradient-to-r from-[#1e3a8a] via-[#2563eb] to-[#3b82f6] text-white"
        }`}
      >
        {isOpen ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
        {!isOpen && <span className="font-semibold text-sm">AI Ёрдамчӣ</span>}
        {!isOpen && (
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-white" />
        )}
      </motion.button>
    </div>
  );
};

export default UnifiedAISystem;
