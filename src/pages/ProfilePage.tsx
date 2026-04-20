import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { UserCircle, Mail, Phone, Globe, Lock, Save } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

export default function ProfilePage() {
  const { user, profile, roles } = useAuth();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    middle_name: "",
    phone: "",
    locale: "tg",
  });
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");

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
    <div className="p-6 space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <UserCircle className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold">{t("common.profile")}</h1>
      </div>

      {/* Header card */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarFallback className="text-xl bg-primary text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-bold text-lg">{fullName}</p>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <Mail className="h-3.5 w-3.5" />{profile?.email}
              </p>
              <div className="flex flex-wrap gap-1 mt-2">
                {roles.map(r => (
                  <Badge key={r.id} variant="secondary" className="text-xs">{t(`roles.${r.role}`)}</Badge>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Personal info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <UserCircle className="h-4 w-4" />Маълумоти шахсӣ
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Насаб</Label>
              <Input value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} />
            </div>
            <div>
              <Label>Ном</Label>
              <Input value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} />
            </div>
          </div>
          <div>
            <Label>Номи падар</Label>
            <Input value={form.middle_name} onChange={e => setForm(p => ({ ...p, middle_name: e.target.value }))} />
          </div>
          <div>
            <Label className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />Телефон</Label>
            <Input value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+992…" />
          </div>
          <div>
            <Label className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" />Забон</Label>
            <Select value={form.locale} onValueChange={v => setForm(p => ({ ...p, locale: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tg">🇹🇯 Тоҷикӣ</SelectItem>
                <SelectItem value="ru">🇷🇺 Русский</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending} className="w-full">
            <Save className="h-4 w-4 mr-2" />Захира кардан
          </Button>
        </CardContent>
      </Card>

      {/* Change password */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Lock className="h-4 w-4" />Тағйири парол
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Пароли нав</Label>
            <Input
              type="password"
              value={pwForm.next}
              onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))}
              placeholder="Ҳадди ақал 8 рамз"
            />
          </div>
          <div>
            <Label>Тасдиқи парол</Label>
            <Input
              type="password"
              value={pwForm.confirm}
              onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))}
            />
          </div>
          {pwError && <p className="text-xs text-red-600">{pwError}</p>}
          <Button
            variant="outline"
            onClick={handlePwSubmit}
            disabled={!pwForm.next || !pwForm.confirm || changePassword.isPending}
            className="w-full"
          >
            <Lock className="h-4 w-4 mr-2" />Паролро тағйир диҳед
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
