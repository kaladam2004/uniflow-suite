import React, { useState, useMemo } from "react";
import { 
  Search, 
  ArrowUpDown, 
  Download, 
  Maximize2, 
  Minimize2, 
  Filter, 
  Printer, 
  ChevronDown,
  X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Badge } from "@/components/ui/badge";

export interface SmartTableColumn<T = any> {
  key?: keyof T | string;
  /** Aliases used by some legacy pages */
  id?: string;
  accessorKey?: string;
  label?: string;
  /** Alias for label (backward compat) */
  header?: string;
  sortable?: boolean;
  filterable?: boolean;
  className?: string;
  width?: string | number;
  numeric?: boolean;
  render?: (value: any, row: any, index?: any) => React.ReactNode;
  /** Alias used by some legacy pages */
  cell?: (value: any, row: any, index?: any) => React.ReactNode;
  size?: number | string;
}

interface SmartTableProps<T = any> {
  data?: T[];
  /** Legacy alias for data */
  rows?: T[];
  columns: SmartTableColumn<T>[];
  title?: string;
  subtitle?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  rowKey?: (row: T, index: number) => string | number;
  onRowClick?: (row: T) => void;
  actions?: React.ReactNode;
  showSearch?: boolean;
  showExport?: boolean;
  showFullscreen?: boolean;
}

export function SmartTable<T extends Record<string, any>>({
  data,
  rows,
  columns,
  title,
  subtitle,
  searchPlaceholder = "Ҷустуҷӯ...",
  emptyMessage,
  rowKey,
  onRowClick,
  actions,
  showSearch = true,
  showExport = true,
  showFullscreen = true,
}: SmartTableProps<T>) {
  const dataset = (data ?? rows ?? []) as T[];
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(columns.map(c => c.key as string));

  // 1. Filtering & Searching
  const filteredData = useMemo(() => {
    let result = [...data];

    if (search) {
      const lowerSearch = search.toLowerCase();
      result = result.filter(row => 
        Object.values(row).some(val => 
          String(val).toLowerCase().includes(lowerSearch)
        )
      );
    }

    if (sortKey) {
      result.sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];
        if (valA < valB) return sortOrder === "asc" ? -1 : 1;
        if (valA > valB) return sortOrder === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, search, sortKey, sortOrder]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
  };

  const exportToCSV = () => {
    const headers = columns.map(c => c.label).join(",");
    const rows = filteredData.map(row => 
      columns.map(c => {
        const val = row[c.key as string];
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(",")
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${title || "export"}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const tableContent = (
    <div className={cn(
      "flex flex-col h-full",
      isFullscreen ? "p-8 bg-background overflow-auto" : ""
    )}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          {isFullscreen && (
             <Button variant="ghost" size="icon" onClick={() => setIsFullscreen(false)} className="rounded-full">
               <X className="h-5 w-5" />
             </Button>
          )}
          <div>
            {title && <h2 className="text-xl font-bold tracking-tight">{title}</h2>}
            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showSearch && (
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-10 rounded-xl bg-muted/20 border-transparent focus:bg-background focus:ring-primary/20 transition-all"
              />
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-10 rounded-xl border-dashed">
                <Filter className="h-4 w-4 mr-2" /> Сутунҳо
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>Намоиши сутунҳо</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {columns.map((col) => (
                <DropdownMenuCheckboxItem
                  key={col.key as string}
                  checked={visibleColumns.includes(col.key as string)}
                  onCheckedChange={(checked) => {
                    if (checked) setVisibleColumns([...visibleColumns, col.key as string]);
                    else setVisibleColumns(visibleColumns.filter(k => k !== col.key));
                  }}
                >
                  {col.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {showExport && (
            <Button variant="outline" size="sm" className="h-10 rounded-xl" onClick={exportToCSV}>
              <Download className="h-4 w-4 mr-2" /> CSV
            </Button>
          )}

          {showFullscreen && (
            <Button 
              variant="outline" 
              size="sm" 
              className="h-10 rounded-xl" 
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
          )}
          
          {actions}
        </div>
      </div>

      <div className="relative border border-border rounded-2xl overflow-hidden bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-muted/30 border-b border-border">
                {columns.filter(c => visibleColumns.includes(c.key as string)).map((col) => (
                  <th 
                    key={col.key as string} 
                    className={cn(
                      "px-4 py-4 font-semibold text-muted-foreground uppercase tracking-wider text-[11px]",
                      col.sortable && "cursor-pointer hover:text-foreground transition-colors",
                      col.className
                    )}
                    onClick={() => col.sortable && handleSort(col.key as string)}
                  >
                    <div className="flex items-center gap-2">
                      {col.label}
                      {col.sortable && <ArrowUpDown className="h-3 w-3 opacity-50" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-20 text-center text-muted-foreground italic">
                    Маълумот ёфт нашуд
                  </td>
                </tr>
              ) : (
                filteredData.map((row, i) => (
                  <tr 
                    key={row.id || i} 
                    className={cn(
                      "border-b border-border last:border-0 hover:bg-muted/20 transition-colors duration-150",
                      onRowClick && "cursor-pointer"
                    )}
                    onClick={() => onRowClick && onRowClick(row)}
                  >
                    {columns.filter(c => visibleColumns.includes(c.key as string)).map((col) => (
                      <td key={col.key as string} className={cn("px-4 py-4", col.className)}>
                        {col.render ? col.render(row[col.key as string], row) : row[col.key as string]}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      <div className="mt-4 flex items-center justify-between px-2 text-xs text-muted-foreground">
        <div>
          Намоиши <strong>{filteredData.length}</strong> аз <strong>{data.length}</strong> сабт
        </div>
        <div className="flex items-center gap-4">
           {/* Pagination placeholder if needed */}
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-[100] bg-background animate-in fade-in duration-300">
        {tableContent}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
      {tableContent}
    </div>
  );
}
