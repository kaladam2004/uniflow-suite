import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Copy } from "lucide-react";
import { GeneratedLesson, formatTime } from "@/lib/scheduleGenerator";
import { WEEKDAYS } from "@/lib/enums";

const WEEKDAY_LABELS: Record<string, string> = {
  monday: "Душанбе",
  tuesday: "Сешанбе",
  wednesday: "Чоршанбе",
  thursday: "Панҷшанбе",
  friday: "Ҷумъа",
  saturday: "Шанбе",
};

const LESSON_KIND_LABELS: Record<string, string> = {
  lecture: "Лекция",
  seminar: "Семинар",
  lab: "Ҷабҳаи адабӣ",
};

const LESSON_KIND_COLOR: Record<string, string> = {
  lecture: "bg-blue-100 text-blue-800",
  seminar: "bg-green-100 text-green-800",
  lab: "bg-purple-100 text-purple-800",
};

export interface SchedulePreviewProps {
  lessons: GeneratedLesson[];
  errors: string[];
  isLoading?: boolean;
  onSave?: () => void;
  onEdit?: (lesson: GeneratedLesson) => void;
  onDragStart?: (lesson: GeneratedLesson) => void;
  onDragOver?: (lesson: GeneratedLesson) => void;
  onDrop?: (lesson: GeneratedLesson) => void;
  onLessonUpdate?: (lesson: GeneratedLesson) => void;
}

export function SchedulePreview({
  lessons,
  errors,
  isLoading = false,
  onSave,
  onEdit,
  onDragStart,
  onDragOver,
  onDrop,
  onLessonUpdate,
}: SchedulePreviewProps) {
  const { t } = useTranslation();
  const [draggedLesson, setDraggedLesson] = useState<GeneratedLesson | null>(null);

  if (lessons.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center py-8">
            <AlertCircle className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">Ҷадвал барои пешнамоиш вуҷуд надорад.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Group lessons by slot for table display
  const allSlots = Array.from(new Set(lessons.map((l) => l.slot_number))).sort((a, b) => a - b);
  const selectedWeekdays = Array.from(new Set(lessons.map((l) => l.weekday))) as string[];

  const handleDragStart = (lesson: GeneratedLesson) => {
    setDraggedLesson(lesson);
    if (onDragStart) onDragStart(lesson);
  };

  const handleDragOver = (e: React.DragEvent, lesson: GeneratedLesson) => {
    e.preventDefault();
    if (onDragOver) onDragOver(lesson);
  };

  const handleDrop = (targetLesson: GeneratedLesson) => {
    if (!draggedLesson || draggedLesson.id === targetLesson.id) {
      setDraggedLesson(null);
      return;
    }

    // Swap the lessons
    if (onDrop) onDrop(targetLesson);
    setDraggedLesson(null);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle>Пешнамоиши Ҷадвал</CardTitle>
          {lessons.length > 0 && (
            <Badge variant="secondary">{lessons.length} дарс</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Errors */}
        {errors.length > 0 && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex gap-2 mb-2">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
              <p className="text-sm font-semibold text-red-700">Масаилҳо бо ҷадвал:</p>
            </div>
            <ul className="text-sm text-red-600 ml-7 space-y-1">
              {errors.map((error, idx) => (
                <li key={idx}>• {error}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b-2 border-gray-300">
                <th className="p-2 text-left font-semibold">Слот</th>
                <th className="p-2 text-left font-semibold">Вақт</th>
                {selectedWeekdays.map((weekday) => (
                  <th key={weekday} className="p-2 text-center font-semibold min-w-[150px]">
                    {WEEKDAY_LABELS[weekday]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {allSlots.map((slot) => {
                const slotLessons = lessons.filter((l) => l.slot_number === slot);
                const slotData = slotLessons[0]; // Get timing from first lesson in slot

                return (
                  <tr key={slot} className="border-b border-gray-200">
                    <td className="p-2 font-semibold text-center">{slot}</td>
                    <td className="p-2 text-center text-xs text-muted-foreground">
                      {slotData ? `${formatTime(slotData.start_time)}–${formatTime(slotData.end_time)}` : "—"}
                    </td>
                    {selectedWeekdays.map((weekday) => {
                      const lesson = lessons.find(
                        (l) => l.weekday === weekday && l.slot_number === slot
                      );

                      return (
                        <td key={`${weekday}_${slot}`} className="p-2 text-center align-top">
                          {lesson ? (
                            <div
                              draggable
                              onDragStart={() => handleDragStart(lesson)}
                              onDragOver={(e) => handleDragOver(e, lesson)}
                              onDrop={() => handleDrop(lesson)}
                              className={`p-2 rounded-lg border cursor-grab active:cursor-grabbing transition-all ${
                                draggedLesson?.id === lesson.id
                                  ? "opacity-50 scale-95"
                                  : "hover:shadow-md"
                              } bg-white border-gray-200`}
                            >
                              <div className="text-left">
                                <div className="font-semibold text-xs">
                                  {lesson.subject_label.split(" — ")[0]}
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {lesson.teacher_label}
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {lesson.classroom_label}
                                </div>
                                <div className="mt-1">
                                  <Badge
                                    variant="outline"
                                    className={`text-[9px] ${LESSON_KIND_COLOR[lesson.lesson_kind] || ""}`}
                                  >
                                    {LESSON_KIND_LABELS[lesson.lesson_kind] || lesson.lesson_kind}
                                  </Badge>
                                </div>
                                {onEdit && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="w-full mt-1 h-6 text-[10px]"
                                    onClick={() => onEdit(lesson)}
                                  >
                                    ✎ Мон
                                  </Button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="p-2 rounded-lg border border-dashed border-gray-300 text-gray-400 text-xs h-full min-h-[80px] flex items-center justify-center">
                              —
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 pt-4 border-t">
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{lessons.length}</div>
            <div className="text-xs text-muted-foreground">Дарсҳо</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{selectedWeekdays.length}</div>
            <div className="text-xs text-muted-foreground">Рӯзҳо</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-primary">{allSlots.length}</div>
            <div className="text-xs text-muted-foreground">Слотҳо/Рӯз</div>
          </div>
        </div>

        {/* Action Buttons */}
        {onSave && (
          <div className="flex gap-2 pt-4 border-t">
            <Button
              onClick={onSave}
              disabled={isLoading || errors.length > 0}
              className="flex-1"
              size="lg"
            >
              {isLoading ? "Сабт дар ҷараён..." : "✓ Ҷадвалро сабт кун"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                // Copy to clipboard as JSON
                const json = JSON.stringify(lessons, null, 2);
                navigator.clipboard.writeText(json);
              }}
              size="lg"
              title="JSON копии журнал ба клипборд"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
