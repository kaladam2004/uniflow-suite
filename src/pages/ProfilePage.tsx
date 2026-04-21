import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { UserCircle, Mail, Phone, Globe, Lock, Save, GraduationCap, School, Hash, Settings2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

export default function ProfilePage() {
  const { user, profile, roles, hasAnyRole } = useAuth();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const isStudent = hasAnyRole(["student"]);

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    middle_name: "",
    phone: "",
    locale: "tg",
  });
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");

  // Fetch student specific details if student
  const { data: studentDetails } = useQuery({
    queryKey: ["profile-student-extra", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("students")
        .select("student_id_number, group:groups(name), faculty:faculties(name_tg)")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user && isStudent,
  });

  useEffect(() => {
    if (profile) {
      setForm({
        first_name: profile.first_name ?? "",
        last_name: profile.last_name ?? "",
        middle_name: (profile as any).middle_name ?? "",
        phone: (profile as any).phone ?? "",
        locale: (profile as any).locale ?? "tg",
      });
    }
  }, [profile]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({
        first_name: form.first_name,
        last_name: form.last_name,
        middle_name: form.middle_name || null,
        phone: form.phone || null,
        locale: form.locale,
      }).eq("user_id", user!.id);
      if (error) throw error;
      i18n.changeLanguage(form.locale);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile"] });
      toast.success("Профил захира шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const changePassword = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.updateUser({ password: pwForm.next });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Парол тағйир ёфт");
      setPwForm({ current: "", next: "", confirm: "" });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handlePwSubmit = () => {
    if (pwForm.next.length < 8) { setPwError("Ҳадди ақал 8 рамз"); return; }
    if (pwForm.next !== pwForm.confirm) { setPwError("Паролҳо мувофиқат намекунанд"); return; }
    setPwError("");
    changePassword.mutate();
  };

  const initials = `${form.first_name?.[0] ?? ""}${form.last_name?.[0] ?? ""}`.toUpperCase() || "?";
  const fullName = [form.last_name, form.first_name].filter(Boolean).join(" ") || profile?.email;

  return (
    <div className="p-6 lg:p-10 space-y-8 max-w-5xl mx-auto">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-black tracking-tight">{t("common.profile")}</h1>
        <p className="text-muted-foreground italic">Танзимоти шахсӣ ва маълумоти аккаунт</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          {/* Avatar Card */}
          <Card className="border-none shadow-premium overflow-hidden">
            <div className="h-24 bg-gradient-to-r from-indigo-600 to-purple-600 w-full" />
            <CardContent className="pt-0 -mt-12 text-center pb-8">
              <Avatar className="h-24 w-24 mx-auto border-4 border-white shadow-lg">
                <AvatarFallback className="text-3xl bg-indigo-600 text-white font-black">{initials}</AvatarFallback>
              </Avatar>
              <h2 className="mt-4 text-xl font-bold text-gray-900">{fullName}</h2>
              <div className="flex flex-wrap justify-center gap-1 mt-3">
                {roles.map(r => (
                  <Badge key={r.id} variant="secondary" className="text-[10px] uppercase font-bold tracking-wider">
                    {t(`roles.${r.role}`)}
                  </Badge>
                ))}
              </div>
              <p className="mt-4 text-sm text-muted-foreground flex items-center justify-center gap-2">
                <Mail className="h-4 w-4" />{profile?.email}
              </p>
            </CardContent>
          </Card>

          {/* Role specific info */}
          {isStudent && studentDetails && (
            <Card className="border-none shadow-premium bg-white">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-gray-500 uppercase flex items-center gap-2">
                  <GraduationCap className="h-4 w-4" /> Маълумоти донишҷӯӣ
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between py-2 border-b border-gray-50">
                   <div className="flex items-center gap-3">
                      <Hash className="h-4 w-4 text-indigo-500" />
                      <span className="text-xs text-muted-foreground">ID донишҷӯ:</span>
                   </div>
                   <span className="text-sm font-mono font-bold">{studentDetails.student_id_number}</span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-gray-50">
                   <div className="flex items-center gap-3">
                      <School className="h-4 w-4 text-indigo-500" />
                      <span className="text-xs text-muted-foreground">Факулта:</span>
                   </div>
                   <span className="text-sm font-bold">{studentDetails.faculty?.name_tg || "—"}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                   <div className="flex items-center gap-3">
                      <Settings2 className="h-4 w-4 text-indigo-500" />
                      <span className="text-xs text-muted-foreground">Гурӯҳ:</span>
                   </div>
                   <span className="text-sm font-bold">{studentDetails.group?.name || "—"}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-2 space-y-6">
          {/* Edit Profile */}
          <Card className="border-none shadow-premium">
            <CardHeader className="border-b border-gray-50 bg-gray-50/50">
              <CardTitle className="text-lg font-extrabold flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-indigo-600" /> Таҳрири маълумот
              </CardTitle>
              <CardDescription>Шумо метавонед маълумоти тамос ва забони интерфейсро тағйир диҳед.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Насаб</Label>
                  <Input value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} className="bg-muted/30 focus-visible:ring-indigo-600" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Ном</Label>
                  <Input value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} className="bg-muted/30 focus-visible:ring-indigo-600" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Номи падар</Label>
                  <Input value={form.middle_name} onChange={e => setForm(p => ({ ...p, middle_name: e.target.value }))} className="bg-muted/30 focus-visible:ring-indigo-600" />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Телефон</Label>
                  <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+992…" className="bg-muted/30 focus-visible:ring-indigo-600" />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-gray-500">Забони барнома</Label>
                <Select value={form.locale} onValueChange={v => setForm(p => ({ ...p, locale: v }))}>
                  <SelectTrigger className="bg-muted/30 focus:ring-indigo-600">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tg">🇹🇯 Тоҷикӣ (Асосӣ)</SelectItem>
                    <SelectItem value="ru">🇷🇺 Русский (Иловагӣ)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="pt-2">
                <Button onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending} className="bg-indigo-600 hover:bg-indigo-700 w-full md:w-auto px-8 transition-all active:scale-95">
                  <Save className="h-4 w-4 mr-2" /> Захира кардани тағйирот
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Security / Password */}
          <Card className="border-none shadow-premium">
            <CardHeader className="border-b border-gray-50 bg-white">
              <CardTitle className="text-lg font-extrabold flex items-center gap-2">
                <Lock className="h-5 w-5 text-indigo-600" /> Амният
              </CardTitle>
              <CardDescription>Тағйир додани парол барои дастрасӣ ба система.</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Пароли нав</Label>
                  <Input
                    type="password"
                    value={pwForm.next}
                    onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))}
                    placeholder="Ҳадди ақал 8 рамз"
                    className="bg-muted/30 focus-visible:ring-indigo-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-gray-500">Тасдиқи пароли нав</Label>
                  <Input
                    type="password"
                    value={pwForm.confirm}
                    onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))}
                    className="bg-muted/30 focus-visible:ring-indigo-600"
                  />
                </div>
              </div>
              {pwError && <p className="text-xs text-red-600 font-bold bg-red-50 p-2 rounded">{pwError}</p>}
              <div className="flex items-center justify-between gap-4 pt-2">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="h-4 w-4 text-green-500" />
                  ID-и шахсии шумо ҳифз шудааст
                </div>
                <Button
                  variant="outline"
                  onClick={handlePwSubmit}
                  disabled={!pwForm.next || !pwForm.confirm || changePassword.isPending}
                  className="border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                >
                  Навсозии парол
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

