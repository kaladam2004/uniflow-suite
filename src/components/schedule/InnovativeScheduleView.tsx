import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Clock, MapPin, User, BookOpen, Layers } from "lucide-react";
import { motion } from "framer-motion";

interface Lesson {
  id: string;
  subject_name: string;
  teacher_name: string;
  room_number: string;
  building: string;
  start_time: string;
  end_time: string;
  type: string;
  is_lab?: boolean;
}

interface DayScheduleProps {
  day: string;
  date?: string;
  lessons: Lesson[];
  isActive?: boolean;
}

const KIND_COLORS: Record<string, string> = {
  lecture: "bg-blue-50 text-blue-600 border-blue-100",
  seminar: "bg-green-50 text-green-600 border-green-100",
  lab: "bg-purple-50 text-purple-600 border-purple-100",
};

export const LessonCard: React.FC<{ lesson: Lesson }> = ({ lesson }) => (
  <motion.div
    initial={{ opacity: 0, x: -10 }}
    animate={{ opacity: 1, x: 0 }}
    className="group relative pl-4 pb-6 last:pb-0"
  >
    {/* Timeline Line */}
    <div className="absolute left-0 top-1 bottom-0 w-[2px] bg-gray-100 group-last:bg-transparent" />
    <div className="absolute left-[-4px] top-1 w-2.5 h-2.5 rounded-full bg-blue-500 border-2 border-white group-hover:scale-125 transition-transform" />

    <Card className="ml-4 p-4 border-gray-100/50 bg-white/50 backdrop-blur-sm shadow-sm hover:shadow-xl hover:shadow-blue-900/5 transition-all group-hover:border-blue-200">
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 tracking-widest uppercase">
          <Clock className="h-3 w-3" />
          {lesson.start_time} — {lesson.end_time}
        </div>
        <Badge variant="outline" className={`text-[10px] px-2 py-0 ${KIND_COLORS[lesson.type] || "bg-gray-50"}`}>
          {lesson.type.toUpperCase()}
        </Badge>
      </div>

      <h4 className="text-sm font-bold text-gray-900 mb-2 leading-tight group-hover:text-blue-600 transition-colors">
        {lesson.subject_name}
      </h4>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <User className="h-3 w-3 text-gray-300" />
          <span className="truncate">{lesson.teacher_name}</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <MapPin className="h-3 w-3 text-gray-300" />
          <span>{lesson.building} {lesson.room_number ? `(${lesson.room_number})` : ""}</span>
        </div>
      </div>
    </Card>
  </motion.div>
);

export const InnovativeScheduleView: React.FC<{
  days: { name: string; lessons: Lesson[] }[];
}> = ({ days }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
      {days.map((day, idx) => (
        <Card 
          key={day.name} 
          className={`p-6 rounded-[32px] border-none shadow-none bg-gray-50/50 hover:bg-white transition-colors duration-500`}
        >
          <div className="mb-8 border-b border-gray-100 pb-4 flex justify-between items-end">
            <div>
              <h3 className="text-lg font-black text-gray-900 leading-none">{day.name}</h3>
              <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-tighter">Нақшаи рӯзона</p>
            </div>
            <div className="text-2xl font-black text-gray-100">0{idx + 1}</div>
          </div>

          <div className="space-y-2">
            {day.lessons.length > 0 ? (
              day.lessons.map((lesson) => (
                <LessonCard key={lesson.id} lesson={lesson} />
              ))
            ) : (
              <div className="py-10 text-center">
                <p className="text-xs text-gray-300 font-medium italic">Дарс нест</p>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
};
