import { useNavigate } from "react-router-dom";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Users, ArrowRight, UserCheck, GraduationCap, Star } from "lucide-react";
import { useParentChildren, childName, childInitials } from "./parentData";

const statusStyle = (status: string | null) => {
  if (status === "active") return { bg: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" };
  if (status === "expelled") return { bg: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" };
  if (status === "graduated") return { bg: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" };
  return { bg: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
};

const statusLabel = (status: string | null) => {
  if (status === "active") return "Фаъол";
  if (status === "expelled") return "Хориҷ";
  if (status === "academic_leave") return "Таъхир";
  if (status === "graduated") return "Хатмкарда";
  return status ?? "—";
};

export default function ParentChildrenPage() {
  const navigate = useNavigate();
  const { children, loading } = useParentChildren();

  const activeCount = children.filter((c) => c.status === "active").length;
  const gpaValues = children.map((c) => c.gpa).filter((g): g is number => typeof g === "number");
  const avgGpa = gpaValues.length ? (gpaValues.reduce((a, b) => a + b, 0) / gpaValues.length).toFixed(2) : "—";

  const mainStats = [
    { label: "Ҳамаи фарзандон", value: children.length, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Фаъол", value: activeCount, icon: UserCheck, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "GPA миёна", value: avgGpa, icon: Star, color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)" },
  ];

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center gap-3">
        <div className="h-8 w-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: "hsl(258 76% 50%)", borderTopColor: "transparent" }} />
        <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Фарзандони ман</h1>
        <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Рӯйхати фарзандоне, ки ба ҳисоби шумо пайваст шудаанд</p>
      </div>

      {children.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {mainStats.map((s) => (
            <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
                <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
              </div>
              <div>
                <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
                <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Фарзандон
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{children.length}</span>
          </h3>
        </div>

        {children.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фарзанд пайваст нашудааст</p>
            <p className="text-[12px] max-w-xs text-center" style={{ color: "hsl(var(--muted-foreground))" }}>Барои пайваст кардани фарзанд ба маъмурият муроҷиат кунед</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {children.map((c) => {
              const status = statusStyle(c.status);
              return (
                <div
                  key={c.id}
                  onClick={() => navigate(`/shared/students/${c.id}`)}
                  className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors cursor-pointer flex-wrap"
                  onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
                >
                  <Avatar className="h-9 w-9 flex-shrink-0">
                    <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(258 83% 58% / 0.12)", color: "hsl(258 76% 50%)" }}>
                      {childInitials(c)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-[140px]">
                    <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{childName(c)}</p>
                    <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{c.student_id_number ?? "—"}</p>
                  </div>

                  <div className="hidden md:block text-[12px] flex-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                    {c.faculty?.name_tg && <div className="truncate max-w-[220px]">{c.faculty.name_tg}</div>}
                    {c.group?.name && <div>{c.group.name}{c.group.code ? ` · ${c.group.code}` : ""}</div>}
                  </div>

                  <div className="hidden sm:flex items-center gap-1 text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                    <GraduationCap className="h-3.5 w-3.5" />
                    {c.course ? `${c.course}-курс` : "—"}
                  </div>

                  <div className="hidden sm:block text-[12px] font-semibold tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                    GPA: {typeof c.gpa === "number" ? c.gpa.toFixed(2) : "—"}
                  </div>

                  <div className="flex items-center gap-3 ml-auto">
                    <Badge className="font-semibold rounded-lg text-[10px] border-0" style={{ background: status.bg, color: status.color }}>
                      {statusLabel(c.status)}
                    </Badge>
                    <div className="hidden sm:inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: "hsl(var(--primary))" }}>
                      Дидан <ArrowRight className="h-3 w-3" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
