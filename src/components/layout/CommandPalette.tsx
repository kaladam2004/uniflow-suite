import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Users,
  GraduationCap,
  Building2,
  FileText,
  Calendar,
  Settings,
  Shield,
  BookOpen,
  User,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getRoleDashboardPath } from "@/lib/role-utils";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { hasAnyRole, signOut, primaryRole } = useAuth();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const runCommand = (command: () => void) => {
    setOpen(false);
    command();
  };

  const isAdmin = hasAnyRole(["super_admin", "rector", "dean"]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder={t("common.commandPlaceholder") || "Type a command or search..."} />
      <CommandList>
        <CommandEmpty>{t("common.noResults")}</CommandEmpty>
        
        <CommandGroup heading={t("nav.general")}>
          <CommandItem onSelect={() => runCommand(() => navigate("/dashboard"))}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            <span>{t("nav.dashboard")}</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate(primaryRole === "student" ? "/student-profile" : "/profile"))}>
            <User className="mr-2 h-4 w-4" />
            <span>{primaryRole === "student" ? "Корти донишҷӯ" : t("nav.profile")}</span>
          </CommandItem>
        </CommandGroup>

        {isAdmin && (
          <CommandGroup heading={t("nav.administration")}>
            <CommandItem onSelect={() => runCommand(() => navigate(`${getRoleDashboardPath(primaryRole)}/faculties`))}>
              <Building2 className="mr-2 h-4 w-4" />
              <span>{t("nav.faculties")}</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => navigate(`${getRoleDashboardPath(primaryRole)}/subjects`))}>
              <BookOpen className="mr-2 h-4 w-4" />
              <span>{t("nav.subjects")}</span>
            </CommandItem>
            {primaryRole === "super_admin" && (
              <CommandItem onSelect={() => runCommand(() => navigate("/super-admin/users"))}>
                <Users className="mr-2 h-4 w-4" />
                <span>{t("nav.users")}</span>
              </CommandItem>
            )}
          </CommandGroup>
        )}

        <CommandGroup heading={t("nav.academic")}>
          <CommandItem onSelect={() => runCommand(() => navigate("/journal"))}>
            <FileText className="mr-2 h-4 w-4" />
            <span>{t("nav.journal")}</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate("/schedule"))}>
            <Calendar className="mr-2 h-4 w-4" />
            <span>{t("nav.schedule")}</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => navigate("/ratings"))}>
            <GraduationCap className="mr-2 h-4 w-4" />
            <span>{t("nav.ratings")}</span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />
        
        <CommandGroup heading={t("common.settings")}>
          <CommandItem onSelect={() => runCommand(() => navigate("/settings"))}>
            <Settings className="mr-2 h-4 w-4" />
            <span>{t("common.settings")}</span>
          </CommandItem>
          <CommandItem onSelect={() => runCommand(() => void signOut())}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>{t("common.logout")}</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
