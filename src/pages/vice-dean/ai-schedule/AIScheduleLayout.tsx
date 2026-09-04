import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SmartTopbar } from "@/components/smart/SmartTopbar";
import { useAuth } from "@/contexts/AuthContext";
import i18n from "@/i18n";
import { AI_SCHEDULE_NAV, AI_SCHEDULE_FLAT_ITEMS, type AIScheduleNavItem } from "./_aiScheduleNav";

const ACCENT = "hsl(217 91% 62%)"; // matches ROLE_ACCENTS.vice_dean

// Same dark-navy sidebar tokens SmartSidebar.tsx uses for every other role —
// this environment reuses them directly instead of the light card tokens so
// the sidebar matches the rest of Smart UMS.
const SB_BG = "hsl(var(--sm-sidebar, 240 8% 11%))";
const SB_BORDER = "1px solid hsl(var(--sm-sidebar-border, 240 7% 16%))";
const SB_BG_2 = "hsl(var(--sm-sidebar-2, 240 7% 16%))";
const SB_TEXT = "hsl(var(--sm-sidebar-text, 240 5% 88%))";
const SB_TEXT_DIM = "hsl(var(--sm-sidebar-text, 240 5% 64%))";
const SB_MUTED = "hsl(var(--sm-sidebar-muted, 240 4% 44%))";

const BADGE_TONE: Record<NonNullable<AIScheduleNavItem["badgeTone"]>, string> = {
  rose: "hsl(346 78% 52%)",
  amber: "hsl(38 92% 50%)",
  blue: "hsl(217 91% 60%)",
};

function isActive(item: AIScheduleNavItem, pathname: string) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(item.to + "/");
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const isRu = i18n.language === "ru";

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "—";
  const initials = userName.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="flex h-full flex-col" style={{ background: SB_BG }}>
      {/* Brand */}
      <div className="flex h-[60px] flex-shrink-0 items-center gap-3 px-4" style={{ borderBottom: SB_BORDER }}>
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl shadow-lg" style={{ background: `linear-gradient(135deg, ${ACCENT}, hsl(258 83% 60%))` }}>
          <span className="text-[11px] font-black text-white">S</span>
        </div>
        <span className="truncate text-[14px] font-bold tracking-tight text-white/90">
          {isRu ? "AI Центр расписания" : "Маркази AI Ҷадвал"}
        </span>
      </div>

      {/* User profile */}
      <div className="mx-3 mb-1 mt-3 flex items-center gap-3 rounded-xl p-3" style={{ background: SB_BG_2, border: SB_BORDER }}>
        <div className="relative h-8 w-8 flex-shrink-0">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg text-[11px] font-black text-white" style={{ background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT})` }}>
            {profile?.avatar_url ? <img src={profile.avatar_url} alt={userName} className="h-full w-full object-cover" /> : initials}
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-[1.5px]" style={{ background: "hsl(152 60% 42%)", borderColor: SB_BG }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold leading-tight" style={{ color: SB_TEXT }}>{userName}</p>
          <p className="mt-0.5 truncate text-[9.5px] font-bold uppercase tracking-wider" style={{ color: ACCENT }}>
            {isRu ? "Зам. декана" : "Муовини декан"}
          </p>
        </div>
      </div>

      {/* Back to Vice Dean */}
      <div className="flex-shrink-0 px-3 pb-2">
        <button
          type="button"
          onClick={() => { onNavigate?.(); navigate("/vice-dean"); }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-[12px] font-semibold transition-colors"
          style={{ background: SB_BG_2, color: SB_TEXT_DIM }}
        >
          <ArrowLeft className="h-3.5 w-3.5" style={{ color: SB_MUTED }} />
          {isRu ? "Назад в панель зам. декана" : "Бозгашт ба панели муовини декан"}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2 custom-scrollbar">
        {AI_SCHEDULE_NAV.map((group) => (
          <div key={group.name}>
            <p className="px-2.5 pb-1.5 text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: SB_MUTED }}>
              {isRu ? group.nameRu : group.name}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item, location.pathname);
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className="group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-colors"
                    style={active
                      ? { background: ACCENT.replace(")", " / 0.14)"), color: SB_TEXT, fontWeight: 600 }
                      : { color: SB_TEXT_DIM, fontWeight: 400 }}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" style={{ color: active ? ACCENT : SB_TEXT_DIM }} strokeWidth={active ? 2.5 : 2} />
                    <span className="flex-1 truncate">{isRu ? item.labelRu : item.label}</span>
                    {!!item.badge && (
                      <span
                        className="flex h-4 min-w-[18px] flex-shrink-0 items-center justify-center rounded-full px-1 text-[9.5px] font-black text-white"
                        style={{ background: BADGE_TONE[item.badgeTone ?? "blue"] }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="flex flex-shrink-0 items-center justify-between px-4 py-3" style={{ borderTop: SB_BORDER }}>
        <span className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: SB_MUTED }}>SMART UMS</span>
        <span className="text-[9px] font-bold" style={{ color: ACCENT }}>AI Schedule</span>
      </div>
    </div>
  );
}

export default function AIScheduleLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const isRu = i18n.language === "ru";

  const currentItem = AI_SCHEDULE_FLAT_ITEMS
    .filter((item) => isActive(item, location.pathname))
    .sort((a, b) => b.to.length - a.to.length)[0];

  return (
    <div className="flex h-screen w-full overflow-hidden" style={{ background: "hsl(var(--background))" }}>
      {/* Desktop sidebar */}
      <aside className="hidden w-[268px] flex-shrink-0 md:block" style={{ borderRight: SB_BORDER }}>
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0" style={{ background: SB_BG, border: "none" }}>
          <SheetTitle className="sr-only">AI Schedule navigation</SheetTitle>
          <SidebarContent onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <div className="flex flex-shrink-0 items-center" style={{ background: "hsl(var(--card))", borderBottom: "1px solid hsl(var(--border))" }}>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="grid h-14 w-14 flex-shrink-0 place-items-center md:hidden"
            style={{ color: "hsl(var(--muted-foreground))" }}
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <SmartTopbar />
          </div>
        </div>

        {/* Breadcrumb */}
        <div
          className="flex flex-shrink-0 items-center gap-1.5 px-4 py-2 text-[11.5px] font-semibold md:px-7"
          style={{ background: "hsl(var(--muted)/0.35)", borderBottom: "1px solid hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
        >
          <NavLink to="/vice-dean/ai-schedule" className="hover:underline" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "AI Центр расписания" : "Маркази AI Ҷадвал"}
          </NavLink>
          {currentItem && !currentItem.end && (
            <>
              <ChevronRight className="h-3 w-3 opacity-50" />
              <span style={{ color: "hsl(var(--foreground))" }}>{isRu ? currentItem.labelRu : currentItem.label}</span>
            </>
          )}
        </div>

        {/* Scrollable content */}
        <main className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
          <div className="mx-auto w-full max-w-[1840px] px-4 py-5 md:px-7 md:py-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
