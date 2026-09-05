import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const WEEKDAYS = [
  { key: "mon", label: "Душанбе" }, { key: "tue", label: "Сешанбе" }, { key: "wed", label: "Чоршанбе" },
  { key: "thu", label: "Панҷшанбе" }, { key: "fri", label: "Ҷумъа" }, { key: "sat", label: "Шанбе" },
];

const TYPE_LABEL: Record<string, string> = {
  time: "Тағйири вақт", room: "Тағйири аудитория", teacher: "Тағйири устод", cancel: "Бекор кардани дарс", other: "Дигар",
};

interface Props {
  lessonId: string;
  lessonLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Lets a teacher ask a schedule manager to change one of their own lessons —
 *  see supabase/migrations/20260905180000_schedule_change_requests.sql for
 *  why approval only records a decision instead of silently rewriting
 *  schedule_lessons itself. */
export function ScheduleChangeRequestDialog({ lessonId, lessonLabel, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const [type, setType] = useState<string>("time");
  const [reason, setReason] = useState("");
  const [weekday, setWeekday] = useState<string>("");
  const [slotId, setSlotId] = useState<string>("");
  const [roomId, setRoomId] = useState<string>("");

  const { data: slots = [] } = useQuery({
    queryKey: ["change-request-slots"],
    queryFn: async () => (await supabase.from("time_slots").select("id, slot_number, start_time, end_time").order("slot_number")).data ?? [],
    enabled: open && type === "time",
  });
  const { data: rooms = [] } = useQuery({
    queryKey: ["change-request-rooms"],
    queryFn: async () => (await supabase.from("classrooms").select("id, building, number").eq("is_active", true).is("deleted_at", null).order("building")).data ?? [],
    enabled: open && type === "room",
  });

  const submit = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Ворид нашудаед");
      const { error } = await supabase.from("schedule_change_requests").insert({
        schedule_lesson_id: lessonId,
        requested_by: auth.user.id,
        request_type: type,
        reason: reason.trim(),
        requested_weekday: type === "time" && weekday ? (weekday as "mon" | "tue" | "wed" | "thu" | "fri" | "sat") : null,
        requested_time_slot_id: type === "time" && slotId ? slotId : null,
        requested_classroom_id: type === "room" && roomId ? roomId : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Дархост фиристода шуд");
      qc.invalidateQueries({ queryKey: ["my-schedule-change-requests"] });
      setReason(""); setWeekday(""); setSlotId(""); setRoomId(""); setType("time");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Дархости тағйири ҷадвал</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-[12.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{lessonLabel}</p>

          <div className="space-y-1.5">
            <Label className="text-xs">Намуди дархост</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {type === "time" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label className="text-xs">Рӯзи дархостшуда</Label>
                <Select value={weekday} onValueChange={setWeekday}>
                  <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{WEEKDAYS.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Вақти дархостшуда</Label>
                <Select value={slotId} onValueChange={setSlotId}>
                  <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{slots.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
          )}

          {type === "room" && (
            <div className="space-y-1.5">
              <Label className="text-xs">Аудиторияи дархостшуда</Label>
              <Select value={roomId} onValueChange={setRoomId}>
                <SelectTrigger className="h-9 rounded-xl text-[12.5px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>{rooms.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.building}-{r.number}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Сабаб</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Сабаби дархостро шарҳ диҳед..." rows={3} className="rounded-xl text-[12.5px]" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} className="rounded-xl">Бекор</Button>
          <Button
            onClick={() => submit.mutate()}
            disabled={submit.isPending || reason.trim().length === 0 || (type === "time" && (!weekday || !slotId)) || (type === "room" && !roomId)}
            className="rounded-xl"
          >
            Фиристодан
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
