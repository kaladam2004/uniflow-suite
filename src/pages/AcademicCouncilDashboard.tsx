import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  BookOpen, Users, Award, TrendingUp, 
  FileText, Calculator, BarChart3, 
  CheckCircle, ShieldCheck, Zap, Globe, Sparkles
} from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export default function AcademicCouncilDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: stats } = useQuery({
    queryKey: ["academic-council-stats-innovative"],
    queryFn: async () => {
      const [
        { count: totalSubjects },
        { count: totalCurriculum },
        { data: ratings },
        { count: pendingSyllabi }
      ] = await Promise.all([
        supabase.from("subjects").select("*", { count: "exact", head: true }),
        supabase.from("curriculum_plans").select("*", { count: "exact", head: true }),
        supabase.from("ratings").select("score"),
        supabase.from("syllabi").select("*", { count: "exact", head: true }).eq("status", "submitted")
      ]);

      const avgRating = ratings?.length ?
        ratings.reduce((sum, r) => sum + (r.score || 0), 0) / ratings.length : 0;

      return {
        totalSubjects: totalSubjects || 0,
        totalCurriculum: totalCurriculum || 0,
        avgRating: avgRating.toFixed(1),
        pendingSyllabi: pendingSyllabi || 0
      };
    }
  });

  const cards = [
    { title: "Фанҳои таълимӣ", value: stats?.totalSubjects, icon: BookOpen, color: "from-blue-500 to-indigo-600", path: "/academic-council/subjects" },
    { title: "Нақшаҳои таълимӣ", value: stats?.totalCurriculum, icon: FileText, color: "from-emerald-500 to-teal-600", path: "/academic-council/curriculum" },
    { title: "Рейтинги миёна", value: stats?.avgRating, icon: Award, color: "from-amber-500 to-orange-600", path: "/ratings" },
    { title: "Силлабусҳои интизор", value: stats?.pendingSyllabi, icon: ShieldCheck, color: "from-rose-500 to-pink-600", path: "/academic-council/syllabi", badge: stats?.pendingSyllabi > 0 ? "NEW" : null },
    { title: "Сифати таҳсилот", value: "94%", icon: Zap, color: "from-violet-500 to-purple-600", path: "/results" },
    { title: "Мониторинг", value: "Active", icon: BarChart3, color: "from-sky-500 to-cyan-600", path: "/ratings" },
    { title: "Шӯрои олимон", value: "V.6", icon: Globe, color: "from-gray-700 to-gray-900", path: "/" },
    { title: "AI Insights", value: "Smart", icon: Sparkles, color: "from-fuchsia-500 to-purple-600", path: "/" },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto py-8">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-4xl font-black text-gray-900 tracking-tight">Шӯрои Олимон</h1>
          <p className="text-gray-500 font-medium">Стратегия ва сифати таълими донишгоҳ</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex -space-x-3">
             {[1,2,3,4].map(i => <div key={i} className="w-10 h-10 rounded-full border-4 border-white bg-gray-200" />)}
          </div>
          <Badge variant="outline" className="h-10 px-4 rounded-full border-gray-200 font-bold">
            {new Date().toLocaleDateString('tj-TJ', { month: 'long', year: 'numeric' })}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <Card 
                className="group relative h-48 rounded-[40px] border-none overflow-hidden cursor-pointer shadow-xl shadow-gray-200/50 hover:shadow-2xl hover:shadow-gray-300 transition-all p-8 flex flex-col justify-between"
                onClick={() => card.path && navigate(card.path)}
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${card.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                
                <div className="relative flex justify-between items-start">
                  <div className={`p-4 rounded-2xl bg-gray-50 group-hover:bg-white/20 transition-colors ${card.color.split(' ')[0].replace('from-', 'text-')}`}>
                    <Icon className="h-6 w-6 group-hover:text-white" />
                  </div>
                  {card.badge && (
                    <Badge className="bg-red-500 text-white border-none animate-bounce">{card.badge}</Badge>
                  )}
                </div>

                <div className="relative">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1 group-hover:text-white/70 transition-colors">
                    {card.title}
                  </p>
                  <h3 className="text-3xl font-black text-gray-900 group-hover:text-white transition-colors">
                    {card.value ?? "..."}
                  </h3>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-8 rounded-[40px] border-gray-100 shadow-sm bg-white">
          <div className="flex justify-between items-center mb-8">
             <h3 className="text-xl font-black text-gray-900">Фаъолияти охирин</h3>
             <Button variant="ghost" className="text-blue-600 font-bold">Ҳамааш</Button>
          </div>
          <div className="space-y-6">
            {[
              { id: 1, text: "Силлабуси фанни 'Математика' тасдиқ шуд", time: "2 соат пеш", icon: CheckCircle, color: "text-green-500" },
              { id: 2, text: "Нақшаи таълимии КТ-2024 илова гардид", time: "5 соат пеш", icon: FileText, color: "text-blue-500" },
              { id: 3, text: "Мулоқоти Шӯрои Олимон: Созишномаи нав", time: "1 рӯз пеш", icon: Users, color: "text-purple-500" },
            ].map(item => (
              <div key={item.id} className="flex items-center gap-4 group cursor-pointer">
                <div className={`p-3 rounded-xl bg-gray-50 group-hover:scale-110 transition-transform ${item.color}`}>
                  <item.icon className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-gray-800 text-sm">{item.text}</p>
                  <p className="text-xs text-gray-400">{item.time}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-8 rounded-[40px] border-none bg-secondary text-secondary-foreground shadow-2xl shadow-secondary/30 overflow-hidden relative">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32" />
          <h3 className="text-xl font-black mb-4 relative z-10">AI Academic Report</h3>
          <p className="text-secondary-foreground/70 text-sm leading-relaxed mb-8 relative z-10">
            Системаи AI муайян кард, ки сифати азхудкунии фанҳои техникӣ дар ин моҳ 12% зиёд шудааст.
          </p>
          <Button className="w-full h-12 bg-background text-secondary font-bold rounded-2xl hover:bg-background/90 relative z-10">
             Муфассал
          </Button>
        </Card>
      </div>
    </div>
  );
}