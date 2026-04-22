import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { AlertCircle } from "lucide-react";

export type Weekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday";

const WEEKDAYS: Weekday[] = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const WEEKDAY_LABELS: Record<Weekday, string> = {
  monday: "Душанбе",
  tuesday: "Сешанбе",
  wednesday: "Чоршанбе",
  thursday: "Панҷшанбе",
  friday: "Ҷумъа",
  saturday: "Шанбе",
};

export interface WeekdaySelectorProps {
  selectedWeekdays: Record<Weekday, boolean>;
  onWeekdayToggle: (weekday: Weekday, selected: boolean) => void;
  onSelectAll: () => void;
  maxDays?: number;
}

export function WeekdaySelector({
  selectedWeekdays,
  onWeekdayToggle,
  onSelectAll,
  maxDays = 6,
}: WeekdaySelectorProps) {
  const selectedCount = WEEKDAYS.filter((day) => selectedWeekdays[day]).length;
  const allSelected = selectedCount === WEEKDAYS.length;
  const tooManySelected = selectedCount > maxDays;

  const handleSelectAllClick = () => {
    onSelectAll();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Рӯзҳои дарсӣ интихоб кунед (ҳадди ақал 1, ҳадди аксар {maxDays})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Select All Button */}
        <div className="flex gap-2">
          <Button
            type="button"
            variant={allSelected ? "default" : "outline"}
            size="sm"
            onClick={handleSelectAllClick}
            className="w-full md:w-auto"
          >
            {allSelected ? "❌ Ҳама аст ҳозор" : "✓ Ҳама"}
          </Button>
          <div className="text-sm text-muted-foreground flex items-center">
            Интихоб: {selectedCount}/{WEEKDAYS.length}
          </div>
        </div>

        {/* Weekday Checkboxes */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {WEEKDAYS.map((weekday) => (
            <div
              key={weekday}
              className={`flex items-center gap-2 p-3 rounded-lg border transition-all cursor-pointer ${
                selectedWeekdays[weekday]
                  ? "border-primary bg-primary/5"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
              onClick={() => {
                const newValue = !selectedWeekdays[weekday];
                if (newValue || selectedCount > 1) {
                  // Allow unchecking always, but check limit when checking
                  if (!newValue || selectedCount < maxDays) {
                    onWeekdayToggle(weekday, newValue);
                  }
                }
              }}
            >
              <Checkbox
                id={`weekday-${weekday}`}
                checked={selectedWeekdays[weekday]}
                onCheckedChange={(checked) => {
                  if (
                    !checked ||
                    selectedCount < maxDays
                  ) {
                    onWeekdayToggle(weekday, !!checked);
                  }
                }}
              />
              <Label
                htmlFor={`weekday-${weekday}`}
                className="text-sm font-medium cursor-pointer"
              >
                {WEEKDAY_LABELS[weekday]}
              </Label>
            </div>
          ))}
        </div>

        {/* Validation Messages */}
        {selectedCount === 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0" />
            <p className="text-sm text-yellow-700">Ҳадди ақал як рӯз интихоб кунед.</p>
          </div>
        )}

        {tooManySelected && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
            <p className="text-sm text-red-700">
              Нафариёқ аз {selectedCount} рӯз интихоб шудаст. Ҳадди аксар {maxDays} рӯз.
            </p>
          </div>
        )}

        {selectedCount > 0 && selectedCount <= maxDays && (
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <p className="text-sm text-green-700">
              ✓ {selectedCount} рӯз интихоб шудааст
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
