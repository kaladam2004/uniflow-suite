import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromTable(name: string) { return (supabase as any).from(name); }

const PENDING_STATUSES = ["pending", "submitted", "under_review"];

export interface BookRow { id: string; title: string; author: string | null; language: string | null; is_published: boolean | null; downloads_count: number | null; file_url: string | null; category: { name_tg: string } | null }
export interface SubmissionRow { id: string; title: string; status: string; created_at: string; file_url: string | null; teacher: { first_name: string | null; last_name: string | null } | null }
export interface DownloadLogRow { id: string; downloaded_at: string; book_id: string | null; book: { title: string } | null; profile: { first_name: string | null; last_name: string | null; role?: string } | null }
export interface AiLogRow { id: string; operation: string; status: string; tokens_used: number | null; model: string | null; created_at: string; user_id: string | null }

export function useRectorLibraryData() {
  const { data: books = [], isLoading: loadingBooks } = useQuery({
    queryKey: ["rector-lib-books"],
    queryFn: async () => {
      const { data, error } = await supabase.from("books").select("id, title, author, language, is_published, downloads_count, file_url, category:book_categories(name_tg)").is("deleted_at", null);
      if (error) return [];
      return (data ?? []) as unknown as BookRow[];
    },
  });

  const { data: submissions = [], isLoading: loadingSubmissions } = useQuery({
    queryKey: ["rector-lib-submissions"],
    queryFn: async () => {
      const { data, error } = await supabase.from("teacher_book_submissions").select("id, title, status, created_at, file_url, teacher:profiles!teacher_book_submissions_teacher_id_fkey(first_name, last_name)").order("created_at", { ascending: false });
      if (error) return [];
      return (data ?? []) as unknown as SubmissionRow[];
    },
  });

  const { data: downloadLogs = [], isLoading: loadingLogs } = useQuery({
    queryKey: ["rector-lib-downloads"],
    queryFn: async () => {
      const { data, error } = await supabase.from("book_download_logs").select("id, downloaded_at, book_id, book:books(title), profile:profiles(first_name, last_name, role)").order("downloaded_at", { ascending: false }).limit(500);
      if (error) return [];
      return (data ?? []) as unknown as DownloadLogRow[];
    },
  });

  const { data: aiLogs = [], isLoading: loadingAi } = useQuery({
    queryKey: ["rector-lib-ai-logs"],
    queryFn: async () => {
      const { data, error } = await fromTable("ai_logs").select("id, operation, status, tokens_used, model, created_at, user_id").eq("operation", "library_chat").order("created_at", { ascending: false }).limit(2000);
      if (error) return [];
      return (data ?? []) as unknown as AiLogRow[];
    },
  });

  const categoryBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    books.forEach(b => { const c = b.category?.name_tg ?? "Дигар"; m.set(c, (m.get(c) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [books]);

  const submissionStats = useMemo(() => ({
    pending: submissions.filter(s => PENDING_STATUSES.includes(s.status)).length,
    approved: submissions.filter(s => s.status === "approved").length,
    rejected: submissions.filter(s => s.status === "rejected").length,
  }), [submissions]);

  const readerStats = useMemo(() => {
    const readers = new Set(downloadLogs.map(l => l.profile ? `${l.profile.first_name}|${l.profile.last_name}` : l.id));
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const active30d = new Set(downloadLogs.filter(l => new Date(l.downloaded_at).getTime() >= thirtyDaysAgo).map(l => l.profile ? `${l.profile.first_name}|${l.profile.last_name}` : l.id));
    return { totalReaders: readers.size, active30d: active30d.size };
  }, [downloadLogs]);

  const aiUsageStats = useMemo(() => {
    const totalCalls = aiLogs.length;
    const uniqueUsers = new Set(aiLogs.map(l => l.user_id).filter(Boolean)).size;
    const tokensUsed = aiLogs.reduce((s, l) => s + (l.tokens_used ?? 0), 0);
    const success = aiLogs.filter(l => l.status === "success").length;
    const failed = aiLogs.filter(l => l.status !== "success").length;
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const last30d = aiLogs.filter(l => new Date(l.created_at).getTime() >= thirtyDaysAgo);
    const byDay = new Map<string, number>();
    last30d.forEach(l => { const d = l.created_at.slice(0, 10); byDay.set(d, (byDay.get(d) ?? 0) + 1); });
    return { totalCalls, uniqueUsers, tokensUsed, success, failed, calls30d: last30d.length, byDay: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])) };
  }, [aiLogs]);

  function downloadsForBook(bookId: string) {
    return downloadLogs.filter(l => l.book_id === bookId);
  }

  return {
    isLoading: loadingBooks || loadingSubmissions || loadingLogs,
    isLoadingAi: loadingAi,
    books, submissions, downloadLogs, categoryBreakdown, submissionStats, readerStats,
    aiLogs, aiUsageStats, downloadsForBook,
  };
}
