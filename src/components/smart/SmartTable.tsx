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
  loading?: boolean;
  loadingRows?: number;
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
  loading = false,
  loadingRows = 6,
}: SmartTableProps<T>) {
  const dataset = (data ?? rows ?? []) as T[];
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(columns.map(c => c.key as string));

  // 1. Filtering & Searching
  const filteredData = useMemo(() => {
    let result = Array.isArray(dataset) ? [...dataset] : [];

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
      isFullscreen ? "p-10 nx-shell overflow-auto" : ""
    )}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          {isFullscreen && (
             <Button 
               variant="ghost" 
               size="icon" 
               onClick={() => setIsFullscreen(false)} 
               className="h-10 w-10 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10"
             >
               <X className="h-5 w-5 text-white" />
             </Button>
          )}
          <div className="min-w-0">
            {title && (
              <h2 className="text-2xl font-black tracking-tighter text-white truncate uppercase">
                <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-white/40">
                  {title}
                </span>
              </h2>
            )}
            {subtitle && (
              <p className="text-[11px] font-black text-white/30 uppercase tracking-[0.2em] mt-1">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {showSearch && (
            <div className="relative w-full md:w-72 group">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/20 group-hover:text-[hsl(var(--nx-indigo))] transition-colors" />
              <Input
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-11 rounded-xl bg-white/[0.03] border-white/5 text-sm font-medium text-white placeholder:text-white/20 focus:bg-white/[0.06] focus:border-[hsl(var(--nx-indigo)/0.3)] transition-all"
              />
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="h-11 rounded-xl border-white/5 bg-white/[0.02] text-white/60 hover:bg-white/[0.06] hover:text-white transition-all px-4">
                <Filter className="h-4 w-4 mr-2.5 opacity-50" />
                <span className="text-xs font-bold uppercase tracking-widest">Сутунҳо</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-[#0D1120]/95 backdrop-blur-2xl border-white/5 p-2 rounded-2xl">
              <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-[0.2em] text-white/30 px-3 py-2">Намоиш</DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-white/5" />
              <div className="mt-1 space-y-0.5">
                {columns.map((col) => (
                  <DropdownMenuCheckboxItem
                    key={col.key as string}
                    checked={visibleColumns.includes(col.key as string)}
                    onCheckedChange={(checked) => {
                      if (checked) setVisibleColumns([...visibleColumns, col.key as string]);
                      else setVisibleColumns(visibleColumns.filter(k => k !== col.key));
                    }}
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-white/60 focus:bg-white/5 focus:text-white cursor-pointer"
                  >
                    {col.label}
                  </DropdownMenuCheckboxItem>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {showExport && (
            <Button variant="outline" className="h-11 rounded-xl border-white/5 bg-white/[0.02] text-white/60 hover:bg-white/[0.06] hover:text-white transition-all" onClick={exportToCSV}>
              <Download className="h-4 w-4 mr-2.5 opacity-50" />
              <span className="text-xs font-bold uppercase tracking-widest">CSV</span>
            </Button>
          )}

          {showFullscreen && (
            <Button 
              variant="outline" 
              className="h-11 w-11 p-0 rounded-xl border-white/5 bg-white/[0.02] text-white/60 hover:bg-white/[0.06] hover:text-white transition-all" 
              onClick={() => setIsFullscreen(!isFullscreen)}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
          )}
          
          {actions}
        </div>
      </div>

      <div className="nx-table-wrap nx-card-premium border-white/5">
        <table className="nx-table">
          <thead>
            <tr>
              {columns.filter(c => visibleColumns.includes(c.key as string)).map((col) => (
                <th 
                  key={col.key as string} 
                  className={cn(
                    "px-6 py-5",
                    col.sortable && "cursor-pointer group/th hover:bg-white/5 transition-colors",
                    col.className
                  )}
                  onClick={() => col.sortable && handleSort(col.key as string)}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={cn(
                      "transition-colors",
                      sortKey === col.key ? "text-[hsl(var(--nx-indigo))]" : ""
                    )}>{col.label}</span>
                    {col.sortable && (
                      <ArrowUpDown className={cn(
                        "h-3 w-3 transition-all duration-300",
                        sortKey === col.key ? "opacity-100 text-[hsl(var(--nx-indigo))]" : "opacity-0 group-hover/th:opacity-50"
                      )} />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: loadingRows }).map((_, i) => (
                <tr key={`sk-${i}`}>
                  {columns.filter(c => visibleColumns.includes(c.key as string)).map((col) => (
                    <td key={col.key as string} className="px-6 py-5">
                      <div className="h-4 w-3/4 rounded skeleton-shimmer" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filteredData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-24 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-white/5 flex items-center justify-center">
                      <Search className="h-5 w-5 text-white/20" />
                    </div>
                    <p className="text-[11px] font-black text-white/20 uppercase tracking-widest">
                      {emptyMessage || "Маълумот ёфт нашуд"}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredData.map((row, i) => (
                <tr 
                  key={row.id || i} 
                  className={cn(
                    "group/tr transition-all duration-300",
                    onRowClick && "cursor-pointer"
                  )}
                  onClick={() => onRowClick && onRowClick(row)}
                >
                  {columns.filter(c => visibleColumns.includes(c.key as string)).map((col) => (
                    <td key={col.key as string} className={cn("px-6 py-5 transition-colors group-hover/tr:bg-white/[0.02]", col.className)}>
                      <div className="font-medium text-white/80 group-hover/tr:text-white transition-colors">
                        {col.render ? col.render(row, row, i) : row[col.key as string]}
                      </div>
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      
      <div className="mt-6 flex items-center justify-between px-4">
        <div className="text-[10px] font-black text-white/20 uppercase tracking-[0.2em]">
          Намоиши <span className="text-white/40">{filteredData.length}</span> аз <span className="text-white/40">{dataset.length}</span> сабт
        </div>
        <div className="flex items-center gap-2">
           {/* Futuristic pagination could go here */}
           <div className="h-1 w-24 bg-white/5 rounded-full overflow-hidden">
             <div 
               className="h-full bg-[hsl(var(--nx-indigo))] shadow-[0_0_10px_hsl(var(--nx-indigo))]" 
               style={{ width: `${(filteredData.length / Math.max(1, dataset.length)) * 100}%` }} 
             />
           </div>
        </div>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-[100] animate-in fade-in duration-500">
        {tableContent}
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-1000 ease-out">
      {tableContent}
    </div>
  );
}
