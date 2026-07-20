/**
 * File-format generators for the Data Exchange Center. Every generator
 * either triggers a browser download directly or returns a Blob (so callers
 * can bundle multiple generated files into a ZIP without re-querying data).
 */
import * as XLSX from "xlsx";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadPdf, type PdfExportOptions } from "@/lib/exportPdf";
import type { ColDef } from "../registry/types";

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function humanize(key: string): string {
  return key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
}

// ── XLSX ─────────────────────────────────────────────────────────────────
export function xlsxBlob(rows: Record<string, unknown>[], sheet: string): Blob {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31) || "Sheet1");
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export function saveXlsx(filename: string, rows: Record<string, unknown>[], sheet: string): void {
  triggerDownload(xlsxBlob(rows, sheet), `${filename}.xlsx`);
}

// ── CSV ──────────────────────────────────────────────────────────────────
export function saveCsv(filename: string, rows: Record<string, unknown>[]): void {
  downloadCsv(`${filename}.csv`, rows);
}
export function csvBlob(rows: Record<string, unknown>[]): Blob {
  const keys = Array.from(rows.reduce<Set<string>>((s, r) => { Object.keys(r).forEach(k => s.add(k)); return s; }, new Set()));
  const escape = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [keys.join(","), ...rows.map(r => keys.map(k => escape((r as Record<string, unknown>)[k])).join(","))].join("\n");
  return new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
}

// ── JSON ─────────────────────────────────────────────────────────────────
export function jsonBlob(rows: Record<string, unknown>[]): Blob {
  return new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
}
export function saveJson(filename: string, rows: Record<string, unknown>[]): void {
  triggerDownload(jsonBlob(rows), `${filename}.json`);
}

// ── XML ──────────────────────────────────────────────────────────────────
function xmlEscape(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(typeof v === "object" ? JSON.stringify(v) : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
export function xmlBlob(rows: Record<string, unknown>[], rootTag: string, rowTag = "row"): Blob {
  const body = rows.map(r => {
    const fields = Object.entries(r).map(([k, v]) => `    <${k}>${xmlEscape(v)}</${k}>`).join("\n");
    return `  <${rowTag}>\n${fields}\n  </${rowTag}>`;
  }).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootTag}>\n${body}\n</${rootTag}>\n`;
  return new Blob([xml], { type: "application/xml" });
}
export function saveXml(filename: string, rows: Record<string, unknown>[], rootTag: string): void {
  triggerDownload(xmlBlob(rows, rootTag), `${filename}.xml`);
}

// ── SQL dump (INSERT statements) ────────────────────────────────────────
function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return `'${s.replace(/'/g, "''")}'`;
}
export function sqlDumpBlob(tableName: string, rows: Record<string, unknown>[]): Blob {
  if (rows.length === 0) return new Blob([`-- ${tableName}: 0 rows\n`], { type: "application/sql" });
  const cols = Object.keys(rows[0]);
  const lines = rows.map(r =>
    `INSERT INTO ${tableName} (${cols.join(", ")}) VALUES (${cols.map(c => sqlLiteral(r[c])).join(", ")});`
  );
  const sql = `-- SMART UMS export — ${tableName} — ${new Date().toISOString()}\nBEGIN;\n${lines.join("\n")}\nCOMMIT;\n`;
  return new Blob([sql], { type: "application/sql" });
}
export function saveSqlDump(filename: string, tableName: string, rows: Record<string, unknown>[]): void {
  triggerDownload(sqlDumpBlob(tableName, rows), `${filename}.sql`);
}

// ── SQLite (via sql.js wasm, lazy-loaded) ───────────────────────────────
async function loadSqlJs() {
  const initSqlJs = (await import("sql.js")).default;
  const wasmUrl = (await import("sql.js/dist/sql-wasm.wasm?url")).default;
  return initSqlJs({ locateFile: () => wasmUrl });
}

function sqliteColType(v: unknown): string {
  if (typeof v === "number") return Number.isInteger(v) ? "INTEGER" : "REAL";
  if (typeof v === "boolean") return "INTEGER";
  return "TEXT";
}

export async function sqliteBlob(tables: { name: string; rows: Record<string, unknown>[] }[]): Promise<Blob> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database();
  for (const { name, rows } of tables) {
    if (rows.length === 0) continue;
    const cols = Object.keys(rows[0]);
    const types = cols.map(c => sqliteColType(rows[0][c]));
    db.run(`CREATE TABLE "${name}" (${cols.map((c, i) => `"${c}" ${types[i]}`).join(", ")});`);
    const placeholders = cols.map(() => "?").join(", ");
    const stmt = db.prepare(`INSERT INTO "${name}" (${cols.map(c => `"${c}"`).join(", ")}) VALUES (${placeholders})`);
    for (const row of rows) {
      stmt.run(cols.map(c => {
        const v = row[c];
        if (v === null || v === undefined) return null;
        if (typeof v === "object") return JSON.stringify(v);
        if (typeof v === "boolean") return v ? 1 : 0;
        return v as string | number;
      }));
    }
    stmt.free();
  }
  const bytes = db.export();
  db.close();
  return new Blob([bytes as BlobPart], { type: "application/x-sqlite3" });
}
export async function saveSqlite(filename: string, tables: { name: string; rows: Record<string, unknown>[] }[]): Promise<void> {
  triggerDownload(await sqliteBlob(tables), `${filename}.sqlite`);
}

// ── ZIP bundle ───────────────────────────────────────────────────────────
export async function zipBlob(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.blob);
  return zip.generateAsync({ type: "blob" });
}
export async function saveZip(filename: string, files: { name: string; blob: Blob }[]): Promise<void> {
  triggerDownload(await zipBlob(files), `${filename}.zip`);
}

// ── PDF (reuses existing lib/exportPdf.ts) ──────────────────────────────
export function savePdf(opts: PdfExportOptions): void {
  downloadPdf(opts);
}

// ── Single entry point: build+download one dataset in one format ────────
export function buildBlob(
  format: "xlsx" | "csv" | "json" | "xml" | "sql",
  rows: Record<string, unknown>[],
  table: string,
  label: string,
): Blob {
  switch (format) {
    case "xlsx": return xlsxBlob(rows, label);
    case "csv":  return csvBlob(rows);
    case "json": return jsonBlob(rows);
    case "xml":  return xmlBlob(rows, table);
    case "sql":  return sqlDumpBlob(table, rows);
  }
}

export function colsOrAuto(rows: Record<string, unknown>[], cols?: ColDef[]): ColDef[] {
  if (cols && cols.length > 0) return cols;
  if (rows.length === 0) return [];
  return Object.keys(rows[0]).map(k => ({ key: k, label: humanize(k) }));
}
