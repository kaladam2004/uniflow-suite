import { Outlet } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { SmartShell, type SmartSidebarItem } from "@/components/smart";
import { useAuth } from "@/contexts/AuthContext";
import i18n from "@/i18n";
import { AI_SCHEDULE_NAV } from "./_aiScheduleNav";

/**
 * AI Schedule Center's layout — reuses the exact same SmartShell/SmartSidebar/
 * SmartTopbar every other role's workspace uses (collapse/expand, mobile
 * drawer, Cmd+K palette, Cmd+B collapse, role accent colors) instead of a
 * bespoke parallel implementation, so this route tree looks and behaves like
 * a native part of Smart UMS rather than a separate visual environment.
 *
 * The one addition specific to this route tree — a way back to the regular
 * Vice Dean dashboard — is expressed as an ordinary (ungrouped) nav item
 * rather than custom sidebar chrome, so SmartSidebar itself needs no changes
 * for every other role.
 */
const ROLE_LABEL: Record<string, { tg: string; ru: string }> = {
  vice_dean: { tg: "Муовини декан", ru: "Зам. декана" },
  dean: { tg: "Декани факултет", ru: "Декан" },
  super_admin: { tg: "Супер Администратор", ru: "Суперадмин" },
};

export default function AIScheduleLayout() {
  const { profile, user, primaryRole } = useAuth();
  const isRu = i18n.language === "ru";

  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email || "—";
  const role = ROLE_LABEL[primaryRole ?? "vice_dean"] ?? ROLE_LABEL.vice_dean;

  const items: SmartSidebarItem[] = [
    { to: "/vice-dean", label: "Бозгашт", labelRu: "Назад", icon: ArrowLeft, end: true },
    ...AI_SCHEDULE_NAV.flatMap((group) =>
      group.items.map((item): SmartSidebarItem => ({
        to: item.to,
        label: item.label,
        labelRu: item.labelRu,
        icon: item.icon,
        end: item.end,
        group: group.name,
        groupRu: group.nameRu,
      })),
    ),
  ];

  return (
    <SmartShell
      brand="SMART UMS"
      user={{ name: userName, role: isRu ? role.ru : role.tg, avatarUrl: profile?.avatar_url }}
      items={items}
      pageTitle={isRu ? "AI Центр расписания" : "Маркази AI Ҷадвал"}
      pageSubtitle={isRu ? "Расписание, конфликты, оптимизация" : "Ҷадвал, ихтилофҳо, оптимизатсия"}
    >
      <Outlet />
    </SmartShell>
  );
}
