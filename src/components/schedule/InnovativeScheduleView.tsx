import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, User } from "lucide-react";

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

const KIND_STYLE: Record<string, { dot: string; badge: string; label: string }> = {
  lecture: {
    dot: "bg-primary",
    badge: "bg-primary/10 text-primary border-primary/20",
    label: "Лексия",
  },
  seminar: {
    dot: "bg-accent",
    badge: "bg-accent/15 text-accent-foreground border-accent/30",
    label: "Семинар",
  },
  lab: {
    dot: "bg-secondary",
    badge: "bg-secondary/10 text-secondary border-secondary/20",
    label: "Лаборатория",
  },
};

export const LessonCard: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  const style = KIND_STYLE[lesson.type] ?? KIND_STYLE.lecture;
  return (
    <div className="group relative pl-5">
      {/* Timeline */}
      <span className="absolute left-0 top-0 bottom-0 w-px bg-border" />
      <span className={`absolute left-[-3px] top-3 h-1.5 w-1.5 rounded-full ${style.dot} ring-2 ring-background`} />

      <div className="rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-accent/5">
        {/* Time + type */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-foreground">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span>{lesson.start_time}</span>
            <span className="text-muted-foreground">–</span>
            <span>{lesson.end_time}</span>
          </div>
          <Badge variant="outline" className={`px-2 py-0 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}>
            {style.label}
          </Badge>
        </div>

        {/* Subject */}
        <h4 className="mb-2 text-sm font-semibold leading-snug text-foreground line-clamp-2">
          {lesson.subject_name}
        </h4>

        {/* Meta */}
        <div className="space-y-1 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate">{lesson.teacher_name}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">
              {lesson.room_number && lesson.room_number !== "TBD"
                ? lesson.room_number
                : "—"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const InnovativeScheduleView: React.FC<{
  days: { name: string; lessons: Lesson[] }[];
}> = ({ days }) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {days.map((day, idx) => (
        <div
          key={day.name}
          className="rounded-xl border border-border bg-card p-4 shadow-sm"
        >
          {/* Day header */}
          <div className="mb-4 flex items-baseline justify-between border-b border-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-foreground">{day.name}</h3>
              <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                {day.lessons.length} дарс
              </p>
            </div>
            <span className="text-lg font-bold tabular-nums text-muted-foreground/40">
              {String(idx + 1).padStart(2, "0")}
            </span>
          </div>

          {/* Lessons */}
          <div className="space-y-3">
            {day.lessons.length > 0 ? (
              day.lessons.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} />)
            ) : (
              <div className="py-8 text-center">
                <p className="text-xs italic text-muted-foreground/60">Дарс нест</p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
