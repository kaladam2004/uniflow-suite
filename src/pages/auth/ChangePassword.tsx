import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Loader2, Lock, ShieldAlert } from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

export default function ChangePassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, refreshProfile } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error(t("auth.passwordTooShort"));
    if (password !== confirm) return toast.error(t("auth.passwordsDoNotMatch"));

    setSubmitting(true);
    const { error: pwError } = await supabase.auth.updateUser({ password });
    if (pwError) {
      setSubmitting(false);
      toast.error(pwError.message);
      return;
    }
    if (user) {
      await supabase.from("profiles").update({ must_change_password: false }).eq("user_id", user.id);
      await refreshProfile();
    }
    setSubmitting(false);
    toast.success(t("auth.passwordChanged"));
    navigate("/dashboard", { replace: true });
  };

  return (
    <AuthLayout title={t("auth.changePasswordTitle")} subtitle={t("auth.changePasswordSubtitle")}>
      <div className="rounded-lg border border-warning/40 bg-warning/10 p-4 mb-4 flex gap-3">
        <ShieldAlert className="h-5 w-5 text-warning shrink-0 mt-0.5" />
        <p className="text-sm text-foreground/80">{t("auth.changePasswordSubtitle")}</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">{t("auth.newPassword")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="password" type="password" required minLength={8} className="pl-9"
              value={password} onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{t("auth.confirmPassword")}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="confirm" type="password" required minLength={8} className="pl-9"
              value={confirm} onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
        </div>
        <Button type="submit" disabled={submitting} className="w-full bg-gradient-primary" size="lg">
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("common.save")}
        </Button>
      </form>
    </AuthLayout>
  );
}
