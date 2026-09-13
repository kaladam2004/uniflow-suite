import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Loader2,
  Mail,
  Lock,
  ShieldCheck,
  Crown,
  GraduationCap,
  Building2,
  Users,
  BookOpen,
  ClipboardList,
  Library,
  BedDouble,
  FileText,
  UserCheck,
  Briefcase,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const schema = z.object({
  email: z.string().trim().min(1, "Почтаи электрониро ворид кунед").email("Формати почта нодуруст"),
  password: z.string().min(6, "Парол бояд камаш 6 аломат бошад"),
});
type FormValues = z.infer<typeof schema>;

const DEMO_PASSWORD = "Smart2026";

type DemoUser = {
  email: string;
  roleKey: string;
  labelTg: string;
  labelRu: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
};

const DEMO_USERS: DemoUser[] = [
  { email: "superadmin@smartums.tj", roleKey: "super_admin", labelTg: "Супер Админ", labelRu: "Супер Админ", icon: ShieldCheck, tone: "from-rose-600 to-red-700" },
  { email: "rector@smartums.tj", roleKey: "rector", labelTg: "Ректор", labelRu: "Ректор", icon: Crown, tone: "from-amber-500 to-orange-600" },
  { email: "council@smartums.tj", roleKey: "academic_council", labelTg: "Шӯрои олимон", labelRu: "Учёный совет", icon: Briefcase, tone: "from-violet-500 to-purple-600" },
  { email: "dean@smartums.tj", roleKey: "dean", labelTg: "Декан", labelRu: "Декан", icon: Building2, tone: "from-blue-600 to-indigo-600" },
  { email: "vicedean@smartums.tj", roleKey: "vice_dean", labelTg: "Муовини декан", labelRu: "Зам. декана", icon: Building2, tone: "from-indigo-500 to-blue-600" },
  { email: "hod@smartums.tj", roleKey: "head_of_department", labelTg: "Мудири кафедра", labelRu: "Зав. кафедрой", icon: Users, tone: "from-cyan-500 to-blue-500" },
  { email: "teacher1@smartums.tj", roleKey: "teacher", labelTg: "Омӯзгор", labelRu: "Преподаватель", icon: BookOpen, tone: "from-emerald-500 to-teal-600" },
  { email: "curator@smartums.tj", roleKey: "curator", labelTg: "Куратор", labelRu: "Куратор", icon: UserCheck, tone: "from-teal-500 to-cyan-600" },
  { email: "student1@smartums.tj", roleKey: "student", labelTg: "Донишҷӯ", labelRu: "Студент", icon: GraduationCap, tone: "from-sky-500 to-blue-500" },
  { email: "parent@smartums.tj", roleKey: "parent", labelTg: "Волидайн", labelRu: "Родитель", icon: Users, tone: "from-pink-500 to-rose-500" },
  { email: "registrar@smartums.tj", roleKey: "registrar", labelTg: "Регистратор", labelRu: "Регистратор", icon: ClipboardList, tone: "from-slate-500 to-slate-700" },
  { email: "library@smartums.tj", roleKey: "librarian", labelTg: "Китобдор", labelRu: "Библиотекарь", icon: Library, tone: "from-yellow-500 to-amber-600" },
  { email: "dorm@smartums.tj", roleKey: "dormitory_manager", labelTg: "Мудири хобгоҳ", labelRu: "Зав. общежитием", icon: BedDouble, tone: "from-orange-500 to-red-500" },
  { email: "exam@smartums.tj", roleKey: "exam_manager", labelTg: "Мудири имтиҳон", labelRu: "Менеджер экз.", icon: FileText, tone: "from-fuchsia-500 to-pink-600" },
  { email: "test@smartums.tj", roleKey: "test_center_admin", labelTg: "Маркази санҷиш", labelRu: "Тест-центр", icon: Sparkles, tone: "from-purple-500 to-fuchsia-600" },
];

export default function Login() {
  const { t, i18n } = useTranslation();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);
  const [quickLoadingEmail, setQuickLoadingEmail] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || "/dashboard";

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isValid },
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: "onChange" });

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    const { error } = await signIn(values.email, values.password);
    setSubmitting(false);
    if (error) {
      toast.error(t("auth.invalidCredentials"));
      return;
    }
    navigate(from, { replace: true });
  };

  const quickLogin = async (user: DemoUser) => {
    setQuickLoadingEmail(user.email);
    setValue("email", user.email);
    setValue("password", DEMO_PASSWORD);
    const { error } = await signIn(user.email, DEMO_PASSWORD);
    setQuickLoadingEmail(null);
    if (error) {
      toast.error(`${user.labelTg}: ${error.message}`);
      return;
    }
    toast.success(`✓ ${i18n.language === "ru" ? user.labelRu : user.labelTg}`);
    navigate(from, { replace: true });
  };

  const isRu = i18n.language === "ru";

  return (
    <AuthLayout title={t("auth.loginTitle")} subtitle={t("auth.loginSubtitle")}>
      <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
        <div className="flex items-center gap-2 font-bold text-primary mb-1">
          <ShieldCheck className="h-3.5 w-3.5" />
          {isRu ? "Супер Админ" : "Супер Админ"}
        </div>
        <div className="font-mono text-muted-foreground">superadmin@smartums.tj</div>
        <div className="font-mono text-muted-foreground">Smart2026</div>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t("auth.email")}</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="email"
              type="email"
              placeholder="user@university.tj"
              className="pl-9"
              autoComplete="email"
              {...register("email")}
            />
          </div>
          {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("auth.password")}</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              {t("auth.forgotPassword")}
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              className="pl-9"
              autoComplete="current-password"
              {...register("password")}
            />
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>

        <Button
          type="submit"
          disabled={submitting || !isValid}
          className="w-full bg-gradient-primary hover:opacity-95 shadow-elegant"
          size="lg"
        >
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitting ? t("auth.loggingIn") : t("auth.loginButton")}
        </Button>
      </form>

      {/* === Link to About Page (Showcase Center) === */}
      <div className="mt-8 space-y-2">
        <Link
          to="/about"
          className="flex items-center justify-center gap-2 w-full p-3.5 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-emerald-500/10 border border-indigo-500/20 rounded-xl hover:bg-indigo-500/20 transition-colors group"
        >
          <Sparkles className="h-5 w-5 text-indigo-500 group-hover:animate-pulse" />
          <span className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-600">
            {isRu ? "Архитектура и Презентация (About)" : "Меъморӣ ва Муаррифӣ (About)"}
          </span>
          <ChevronRight className="h-4 w-4 text-indigo-500 ml-auto group-hover:translate-x-1 transition-transform" />
        </Link>

        <a
          href="https://edms-umber.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full p-3.5 bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-teal-500/10 border border-blue-500/20 rounded-xl hover:bg-blue-500/20 transition-colors group"
        >
          <FileText className="h-5 w-5 text-blue-500 group-hover:animate-pulse" />
          <span className="font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-500 to-teal-600">
            Бахши Ҳуҷҷатгузорӣ
          </span>
          <ChevronRight className="h-4 w-4 text-blue-500 ml-auto group-hover:translate-x-1 transition-transform" />
        </a>
      </div>

      {/* === Quick Login Demo Panel === */}
      <div className="mt-6 pt-6 border-t border-border/60">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold tracking-tight">
            {isRu ? "Быстрый вход (Demo)" : "Воридшавии тез (Demo)"}
          </h3>
          <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
            {DEMO_PASSWORD}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {isRu
            ? "Один клик — мгновенный вход в любую из 15 ролей."
            : "Як клик — фавран ба яке аз 15 нақш ворид шавед."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1 -mr-1">
          {DEMO_USERS.map((u) => {
            const Icon = u.icon;
            const isLoading = quickLoadingEmail === u.email;
            return (
              <button
                key={u.email}
                type="button"
                onClick={() => quickLogin(u)}
                disabled={!!quickLoadingEmail}
                className="group relative flex items-center gap-3 rounded-lg border border-border bg-card hover:bg-accent/40 hover:border-primary/40 px-3 py-2.5 text-left transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className={`shrink-0 rounded-md bg-gradient-to-br ${u.tone} p-1.5 text-white shadow-sm`}>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-semibold leading-tight truncate">
                    {isRu ? u.labelRu : u.labelTg}
                  </span>
                  <span className="block text-[10px] text-muted-foreground font-mono truncate">
                    {u.email}
                  </span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition" />
              </button>
            );
          })}
        </div>
      </div>
    </AuthLayout>
  );
}
