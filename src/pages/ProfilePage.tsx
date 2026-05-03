import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Mail, Phone, Lock, Save, User as UserIcon, Globe2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

export default function ProfilePage() {
  const { user, profile, roles, hasAnyRole } = useAuth();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const isStudent = hasAnyRole(["student"]);

  const [form, setForm] = useState({
    first_name: "", last_name: "", middle_name: "", phone: "", locale: "tg",
  });
  const [pwForm, setPwForm] = useState({ next: "", confirm: "" });
  const [pwError, setPwError] = useState("");

  const { data: studentDetails } = useQuery({
    queryKey: ["profile-student-extra", user?.id],
    enabled: !!user && isStudent,
    queryFn: async () => (await supabase.from("students")
      .select("student_id_number, group:groups(name), faculty:faculties(name_tg)")
      .eq("user_id", user!.id).maybeSingle()).data,
  });

  useEffect(() => {
    if (profile) setForm({
      first_name: profile.first_name ?? "",
      last_name: profile.last_name ?? "",
      middle_name: (profile as any).middle_name ?? "",
      phone: (profile as any).phone ?? "",
      locale: (profile as any).locale ?? "tg",
    });
  }, [profile]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({
        first_name: form.first_name, last_name: form.last_name,
        middle_name: form.middle_name || null, phone: form.phone || null, locale: form.locale,
      }).eq("user_id", user!.id);
      if (error) throw error;
      i18n.changeLanguage(form.locale);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["profile"] }); toast.success("Захира шуд"); },
    onError: (e: any) => toast.error(e.message),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: pwForm.next });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Парол тағйир ёфт"); setPwForm({ next: "", confirm: "" }); },
    onError: (e: any) => toast.error(e.message),
  });

  const handlePwSubmit = () => {
    if (pwForm.next.length < 8) { setPwError("Ҳадди ақал 8 рамз"); return; }
    if (pwForm.next !== pwForm.confirm) { setPwError("Паролҳо мувофиқат намекунанд"); return; }
    setPwError(""); changePassword.mutate();
  };

  const initials = `${form.first_name?.[0] ?? ""}${form.last_name?.[0] ?? ""}`.toUpperCase() || "?";
  const fullName = [form.last_name, form.first_name, form.middle_name].filter(Boolean).join(" ") || profile?.email;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Compact header */}
      <Card className="border-border">
        <CardContent className="p-4 flex items-center gap-4">
          <Avatar className="h-14 w-14">
            <AvatarFallback className="bg-primary text-primary-foreground font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-semibold truncate">{fullName}</h1>
            <p className="text-xs text-muted-foreground truncate flex items-center gap-1.5">
              <Mail className="h-3 w-3" />{profile?.email}
            </p>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {roles.map(r => (
                <Badge key={r.id} variant="secondary" className="text-[10px] px-1.5 py-0 h-4 uppercase">
                  {t(`roles.${r.role}`)}
                </Badge>
              ))}
              {isStudent && studentDetails && (
                <>
                  {studentDetails.group?.name && <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{studentDetails.group.name}</Badge>}
                  {studentDetails.student_id_number && <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-mono">{studentDetails.student_id_number}</Badge>}
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="info">
        <TabsList className="h-9">
          <TabsTrigger value="info" className="text-xs"><UserIcon className="h-3.5 w-3.5 mr-1.5" />Маълумот</TabsTrigger>
          <TabsTrigger value="security" className="text-xs"><Lock className="h-3.5 w-3.5 mr-1.5" />Амният</TabsTrigger>
        </TabsList>

        <TabsContent value="info" className="mt-3">
          <Card className="border-border">
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Насаб">
                  <Input value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} className="h-9" />
                </Field>
                <Field label="Ном">
                  <Input value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} className="h-9" />
                </Field>
                <Field label="Номи падар">
                  <Input value={form.middle_name} onChange={e => setForm(p => ({ ...p, middle_name: e.target.value }))} className="h-9" />
                </Field>
                <Field label="Телефон">
                  <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+992…" className="h-9" />
                </Field>
              </div>
              <Field label="Забон">
                <Select value={form.locale} onValueChange={v => setForm(p => ({ ...p, locale: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">🇹🇯 Тоҷикӣ</SelectItem>
                    <SelectItem value="ru">🇷🇺 Русский</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="flex justify-end pt-1">
                <Button size="sm" onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending}>
                  <Save className="h-3.5 w-3.5 mr-1.5" /> Захира
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-3">
          <Card className="border-border">
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Пароли нав">
                  <Input type="password" value={pwForm.next} onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))} placeholder="Ҳадди ақал 8 рамз" className="h-9" />
                </Field>
                <Field label="Тасдиқи парол">
                  <Input type="password" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} className="h-9" />
                </Field>
              </div>
              {pwError && <p className="text-xs text-destructive">{pwError}</p>}
              <div className="flex justify-end pt-1">
                <Button size="sm" variant="outline" onClick={handlePwSubmit} disabled={!pwForm.next || !pwForm.confirm || changePassword.isPending}>
                  Навсозӣ
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">{label}</Label>
      {children}
    </div>
  );
}
