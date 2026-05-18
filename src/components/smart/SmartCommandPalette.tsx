import { useEffect } from "react";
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
import i18n from "@/i18n";
import type { SmartSidebarItem } from "./SmartSidebar";

interface SmartCommandPaletteProps {
  items: SmartSidebarItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Cmd+K (Ctrl+K) palette for fast role-aware navigation.
 * Items are grouped by their `group` field, falling back to "Навигатсия".
 */
export function SmartCommandPalette({ items, open, onOpenChange }: SmartCommandPaletteProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const isRu = i18n.language === "ru";

  const defaultGroup = isRu ? "Навигация" : "Навигатсия";

  // Group items preserving original order
  const groups: { key: string; name: string; items: SmartSidebarItem[] }[] = [];
  for (const item of items) {
    const key = item.group ?? "__default__";
    const existing = groups.find((g) => g.key === key);
    if (existing) {
      existing.items.push(item);
    } else {
      const name =
        key === "__default__"
          ? defaultGroup
          : isRu
          ? (item.groupRu ?? key)
          : key;
      groups.push({ key, name, items: [item] });
    }
  }

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder={isRu ? "Поиск страниц... (Cmd+K)" : "Ҷустуҷӯи саҳифа... (Cmd+K)"} />
      <CommandList>
        <CommandEmpty>{isRu ? "Ничего не найдено." : "Ҳеҷ чиз ёфт нашуд."}</CommandEmpty>
        {groups.map((g, idx) => (
          <div key={g.key}>
            {idx > 0 && <CommandSeparator />}
            <CommandGroup heading={g.name}>
              {g.items.map((item) => {
                const Icon = item.icon;
                const label = isRu ? (item.labelRu ?? item.label) : item.label;
                return (
                  <CommandItem
                    key={item.to}
                    value={`${g.name} ${label} ${item.to}`}
                    onSelect={() => go(item.to)}
                  >
                    <Icon className="mr-2 h-4 w-4" strokeWidth={1.75} />
                    <span>{label}</span>
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      {item.to}
                    </span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </div>
        ))}
      </CommandList>
    </CommandDialog>
  );
}

/** Hook: opens palette on Cmd/Ctrl+K */
export function useCommandPaletteShortcut(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setOpen]);
}
