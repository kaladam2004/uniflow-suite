import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SmartTopbar } from "@/components/smart/SmartTopbar";
import i18n from "@/i18n";
import { AI_SCHEDULE_NAV, AI_SCHEDULE_FLAT_ITEMS, type AIScheduleNavItem } from "./_aiScheduleNav";

const ACCENT = "hsl(217 91% 62%)"; // matches ROLE_ACCENTS.vice_dean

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
  const isRu = i18n.language === "ru";

  return (
    <div className="flex h-full flex-col" style={{ background: "hsl(var(--card))" }}>
      {/* Brand */}
      <div className="flex h-[60px] flex-shrink-0 items-center gap-2.5 px-4" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl shadow-sm" style={{ background: `linear-gradient(135deg, ${ACCENT}, hsl(258 83% 60%))` }}>
          <span className="text-[11px] font-black text-white">S</span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-bold leading-tight" style={{ color: "hsl(var(--foreground))" }}>
            {isRu ? "AI Центр расписания" : "Маркази AI Ҷадвал"}
          </p>
          <p className="truncate text-[9.5px] font-semibold uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
            {isRu ? "Зам. декана" : "Муовини декан"}
          </p>
        </div>
      </div>

      {/* Back to Vice Dean */}
      <div className="flex-shrink-0 p-2.5" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
        <button
          type="button"
          onClick={() => { onNavigate?.(); navigate("/vice-dean"); }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[12.5px] font-semibold transition-colors"
          style={{ background: "hsl(var(--muted)/0.6)", color: "hsl(var(--foreground))" }}
        >
          <ArrowLeft className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
          {isRu ? "Назад в панель зам. декана" : "Бозгашт ба панели муовини декан"}
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-3 custom-scrollbar">
        {AI_SCHEDULE_NAV.map((group) => (
          <div key={group.name}>
            <p className="px-2.5 pb-1.5 text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: "hsl(var(--muted-foreground))" }}>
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
                    className="group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] transition-all"
                    style={active
                      ? { background: `${ACCENT.replace(")", " / 0.12)")}`, color: ACCENT, fontWeight: 600, borderLeft: `2px solid ${ACCENT}` }
                      : { color: "hsl(var(--muted-foreground))", borderLeft: "2px solid transparent" }}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" style={{ color: active ? ACCENT : "hsl(var(--muted-foreground))" }} strokeWidth={active ? 2.4 : 2} />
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
      <div className="flex flex-shrink-0 items-center justify-between px-4 py-3" style={{ borderTop: "1px solid hsl(var(--border))" }}>
        <span className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: "hsl(var(--muted-foreground))" }}>SMART UMS</span>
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
      <aside className="hidden w-[268px] flex-shrink-0 md:block" style={{ borderRight: "1px solid hsl(var(--border))" }}>
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0">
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
