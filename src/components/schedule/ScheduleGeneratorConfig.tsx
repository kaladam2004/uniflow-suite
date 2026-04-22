import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import { formatTime, getShiftLabel } from "@/lib/scheduleGenerator";

export interface ScheduleGeneratorConfigProps {
  groupId: string;
  groups: Array<{ id: string; name: string; code: string }>;
  onGroupChange: (groupId: string) => void;

  shift: "shift1" | "shift2" | "";
  onShiftChange: (shift: "shift1" | "shift2") => void;

  slots: Array<{ id: string; slot_number: number; start_time: string; end_time: string }>;
  semesterId: string;
  semesters: Array<{ id: string; type: string; is_current: boolean }>;
  onSemesterChange: (semesterId: string) => void;

  onGenerateClick: () => void;
  isLoading?: boolean;
}

export function ScheduleGeneratorConfig({
  groupId,
  groups,
  onGroupChange,
  shift,
  onShiftChange,
  slots,
  semesterId,
  semesters,
  onSemesterChange,
  onGenerateClick,
  isLoading = false,
}: ScheduleGeneratorConfigProps) {
  const { t } = useTranslation();
  const [errors, setErrors] = useState<string[]>([]);

  const validateConfig = (): boolean => {
    const newErrors: string[] = [];
    if (!groupId) newErrors.push("Гурӯҳро интихоб кунед.");
    if (!semesterId) newErrors.push("Семестрро интихоб кунед.");
    if (!shift) newErrors.push("Басти дарсӣ интихоб кунед.");

    setErrors(newErrors);
    return newErrors.length === 0;
  };

  const handleGenerate = () => {
    if (validateConfig()) {
      onGenerateClick();
    }
  };

  const selectedGroup = groups.find((g) => g.id === groupId);
  const selectedSemester = semesters.find((s) => s.id === semesterId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Конфигуратсияи Генератор</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Group Selection */}
        <div className="space-y-2">
          <Label htmlFor="group-select" className="text-sm font-medium">
            1. Гурӯҳ интихоб кунед <span className="text-red-500">*</span>
          </Label>
          <Select value={groupId} onValueChange={onGroupChange}>
            <SelectTrigger id="group-select">
              <SelectValue placeholder="Гурӯҳро интихоб кунед" />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectItem key={group.id} value={group.id}>
                  {group.name} ({group.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedGroup && (
            <p className="text-xs text-muted-foreground">
              Интихоб: <strong>{selectedGroup.name}</strong>
            </p>
          )}
        </div>

        {/* Semester Selection */}
        <div className="space-y-2">
          <Label htmlFor="semester-select" className="text-sm font-medium">
            Семестр <span className="text-red-500">*</span>
          </Label>
          <Select value={semesterId} onValueChange={onSemesterChange}>
            <SelectTrigger id="semester-select">
              <SelectValue placeholder="Семестрро интихоб кунед" />
            </SelectTrigger>
            <SelectContent>
              {semesters.map((sem) => (
                <SelectItem key={sem.id} value={sem.id}>
                  {sem.type} {sem.is_current && <Badge className="ml-2">Ҷорӣ</Badge>}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedSemester && (
            <p className="text-xs text-muted-foreground">
              Интихоб: <strong>{selectedSemester.type}</strong>
              {selectedSemester.is_current && " (ҷорӣ)"}
            </p>
          )}
        </div>

        {/* Shift Selection */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">
            2. Бастро муайян кунед <span className="text-red-500">*</span>
          </Label>
          <p className="text-xs text-muted-foreground mb-3">
            Барои ҳар як дарс: 50 дақиқа + 10 дақиқа перемена = як слот (60 дақиқа)
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {["shift1", "shift2"].map((s) => {
              const shiftSlots = slots.filter((slot) =>
                s === "shift1"
                  ? [1, 2, 3].includes(slot.slot_number)
                  : [4, 5, 6, 7].includes(slot.slot_number)
              );

              const startTime = shiftSlots.length > 0 ? formatTime(shiftSlots[0].start_time) : "";
              const endTime = shiftSlots.length > 0 ? formatTime(shiftSlots[shiftSlots.length - 1].end_time) : "";
              const shiftLabel = s === "shift1" ? "Басти 1" : "Басти 2";

              return (
                <button
                  key={s}
                  onClick={() => onShiftChange(s as "shift1" | "shift2")}
                  className={`p-4 rounded-lg border-2 transition-all text-left ${
                    shift === s
                      ? "border-primary bg-primary/5"
                      : "border-gray-200 bg-white hover:border-primary/50"
                  }`}
                >
                  <div className="font-semibold text-sm">{shiftLabel}</div>
                  {startTime && (
                    <div className="text-sm text-muted-foreground">
                      {startTime}–{endTime}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-2">
                    {shiftSlots.length} слот
                  </div>
                </button>
              );
            })}
          </div>

          {shift && (
            <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-900">
                <strong>Интихоб:</strong> {getShiftLabel(shift as "shift1" | "shift2", slots)}
              </p>
            </div>
          )}
        </div>

        {/* Validation Errors */}
        {errors.length > 0 && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex gap-2">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
              <div className="text-sm text-red-700">
                {errors.map((error, idx) => (
                  <div key={idx}>• {error}</div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Generate Button */}
        <Button
          onClick={handleGenerate}
          disabled={isLoading || !groupId || !semesterId || !shift}
          className="w-full"
          size="lg"
        >
          {isLoading ? "Генератсия дар ҷараёнаст..." : "3. Даҳад рӯзҳо интихоб кунед"}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          Барнома ба қадами интихоби рӯзҳо мегузарад...
        </p>
      </CardContent>
    </Card>
  );
}
