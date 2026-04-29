import React from "react";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, User, BookOpen, GraduationCap, FlaskConical } from "lucide-react";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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

const KIND_STYLE: Record<
  string,
  { dot: string; bar: string; badge: string; label: string; icon: typeof BookOpen }
> = {
  lecture: {
    dot: "bg-primary",
    bar: "bg-primary",
    badge: "bg-primary/10 text-primary border-primary/20",
    label: "Лексия",
    icon: BookOpen,
  },
  seminar: {
    dot: "bg-accent",
    bar: "bg-accent",
    badge: "bg-accent/15 text-accent-foreground border-accent/30",
    label: "Семинар",
    icon: GraduationCap,
  },
  lab: {
    dot: "bg-secondary",
    bar: "bg-secondary",
    badge: "bg-secondary/10 text-secondary border-secondary/20",
    label: "Лаборатория",
    icon: FlaskConical,
  },
  practice: {
    dot: "bg-accent",
    bar: "bg-accent",
    badge: "bg-accent/15 text-accent-foreground border-accent/30",
    label: "Амалӣ",
    icon: GraduationCap,
  },
};

export const LessonCard: React.FC<{ lesson: Lesson }> = ({ lesson }) => {
  const style = KIND_STYLE[lesson.type] ?? KIND_STYLE.lecture;
  const Icon = style.icon;

  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        <div className="group relative cursor-pointer pl-4">
          {/* Timeline line */}
          <span className="absolute left-0 top-2 bottom-2 w-px bg-border group-hover:bg-primary/40 transition-colors" />
          {/* Dot */}
          <span
            className={`absolute left-[-3px] top-3 h-2 w-2 rounded-full ${style.dot} ring-2 ring-background transition-transform group-hover:scale-125`}
          />

          <div className="rounded-lg border border-border bg-card p-2.5 transition-all duration-200 group-hover:border-primary/50 group-hover:shadow-md group-hover:-translate-y-0.5">
            {/* Time row */}
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums text-foreground">
                <Clock className="h-3 w-3 text-muted-foreground" />
                {lesson.start_time}
              </span>
              <TooltipProvider delayDuration={150}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded border ${style.badge}`}
                      aria-label={style.label}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-[11px] font-semibold">
                    {style.label}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Subject — truncated */}
            <h4 className="text-[12px] font-semibold leading-tight text-foreground line-clamp-2">
              {lesson.subject_name}
            </h4>

            {/* Quick meta */}
            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-muted-foreground">
              <span className="truncate">
                {lesson.room_number && lesson.room_number !== "TBD" ? lesson.room_number : "—"}
              </span>
            </div>
          </div>
        </div>
      </HoverCardTrigger>

      {/* Expanded hover detail */}
      <HoverCardContent
        side="right"
        align="start"
        sideOffset={12}
        className="w-80 p-0 overflow-hidden border-border shadow-xl"
      >
        {/* Top accent bar */}
        <div className={`h-1.5 w-full ${style.bar}`} />

        <div className="p-4 space-y-3">
          {/* Big time display */}
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <div className="flex items-baseline gap-1.5 text-2xl font-bold tabular-nums text-foreground">
                <span>{lesson.start_time}</span>
                <span className="text-muted-foreground/40 text-lg">–</span>
                <span>{lesson.end_time}</span>
              </div>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                50 дақиқа дарс
              </p>
            </div>
            <Badge variant="outline" className={`${style.badge} font-bold`}>
              <Icon className="mr-1 h-3 w-3" />
              {style.label}
            </Badge>
          </div>

          {/* Subject — full */}
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Фанн
            </p>
            <p className="mt-0.5 text-sm font-semibold leading-snug text-foreground">
              {lesson.subject_name}
            </p>
          </div>

          {/* Teacher */}
          <div className="flex items-start gap-2.5 rounded-md bg-muted/40 p-2.5">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Омӯзгор
              </p>
              <p className="text-sm font-medium text-foreground truncate">
                {lesson.teacher_name || "—"}
              </p>
            </div>
          </div>

          {/* Room */}
          <div className="flex items-start gap-2.5 rounded-md bg-muted/40 p-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Синфхона
              </p>
              <p className="text-sm font-medium text-foreground truncate">
                {lesson.room_number && lesson.room_number !== "TBD"
                  ? lesson.room_number
                  : "Муайян нашудааст"}
              </p>
            </div>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
};

export const InnovativeScheduleView: React.FC<{
  days: { name: string; lessons: Lesson[] }[];
}> = ({ days }) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {days.map((day, idx) => {
        // Sort lessons by start_time so order is correct
        const sorted = [...day.lessons].sort((a, b) =>
          (a.start_time ?? "").localeCompare(b.start_time ?? "")
        );
        return (
          <div
            key={day.name}
            className="rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md"
          >
            {/* Day header */}
            <div className="mb-4 flex items-baseline justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">{day.name}</h3>
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  {sorted.length} дарс
                </p>
              </div>
              <span className="text-lg font-bold tabular-nums text-muted-foreground/30">
                {String(idx + 1).padStart(2, "0")}
              </span>
            </div>

            {/* Lessons */}
            <div className="space-y-2.5">
              {sorted.length > 0 ? (
                sorted.map((lesson) => <LessonCard key={lesson.id} lesson={lesson} />)
              ) : (
                <div className="py-8 text-center">
                  <p className="text-xs italic text-muted-foreground/60">Дарс нест</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
