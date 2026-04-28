import { KnowledgeAI } from "@/components/ai/KnowledgeAI";

export default function HodAIAssistantPage() {
  return (
    <div className="h-[calc(100vh-180px)] flex flex-col rounded-3xl overflow-hidden border border-gray-100 shadow-xl bg-white">
      <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-[#1e3a8a] to-[#3b82f6] text-white">
        <h2 className="font-bold text-lg leading-none">AI Ёрдамчӣ</h2>
        <p className="text-xs text-blue-100 mt-1 opacity-80">Дар бораи юкламаҳо, силлабусҳо ва ҷадвали кафедра пурсед</p>
      </div>
      <div className="flex-1 overflow-hidden">
        <KnowledgeAI embedded />
      </div>
    </div>
  );
}
