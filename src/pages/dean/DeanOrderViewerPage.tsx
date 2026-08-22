/**
 * DeanOrderViewerPage — саҳифаи расмии фармони донишҷӯй барои Dean/Vice-Dean.
 * Ҳамон забони визуалии RectorOrderViewerPage (A4, декрет/приказ-и воқеӣ),
 * вале бе панели қарор — Dean ҳуқуқи тасдиқ/радди фармонро надорад (мутобиқ
 * ба RLS-и система, тасдиқ танҳо аз ҷониби Rector/Admin аст).
 */
import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import {
  ArrowLeft, Printer, FileDown, Loader2, History, Paperclip, Download,
  ExternalLink, Users, Building2, ScrollText, Circle, ChevronRight, FileWarning,
} from "lucide-react";
import { exportOrderPdf } from "@/lib/exportOrderPdf";
import {
  OrderRow, StudentLite, FacultyLite, GroupLite, ProfileLite,
  ORDER_TYPE_META, STATUS_META, STATUS_STYLE, PRIMARY, UNIVERSITY_NAME,
  fmtDate, fmtDateLong, buildOrderText,
} from "@/pages/rector/orders/shared";
import { initials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default function DeanOrderViewerPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const base = pathname.split("/")[1];
  const [pdfBusy, setPdfBusy] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const { data: order, isLoading: orderLoading } = useQuery({
    queryKey: ["dean-order-viewer", orderId],
    enabled: !!orderId,
    queryFn: async (): Promise<OrderRow | null> => {
      const { data, error } = await supabase
        .from("student_orders")
        .select("id, order_number, order_type, status, order_date, effective_date, reason, notes, created_at, updated_at, issued_at, created_by, issued_by, file_url, student_id")
        .eq("id", orderId!)
        .maybeSingle();
      if (error) throw error;
      return data as OrderRow | null;
    },
  });

  const { data: student } = useQuery({
    queryKey: ["dean-order-viewer-student", order?.student_id],
    enabled: !!order?.student_id,
    queryFn: async (): Promise<StudentLite | null> => {
      const { data } = await supabase
        .from("students")
        .select("id, user_id, student_id_number, group_id, faculty_id, profile:profiles(first_name, last_name, avatar_url)")
        .eq("id", order!.student_id).maybeSingle();
      return data as unknown as StudentLite | null;
    },
  });

  const { data: org } = useQuery({
    queryKey: ["dean-order-viewer-org", student?.faculty_id, student?.group_id],
    enabled: !!student,
    queryFn: async () => {
      const [{ data: fac }, { data: grp }] = await Promise.all([
        supabase.from("faculties").select("id, name_tg").eq("id", student!.faculty_id).maybeSingle(),
        supabase.from("groups").select("id, name, faculty_id").eq("id", student!.group_id).maybeSingle(),
      ]);
      return { fac: fac as FacultyLite | null, grp: grp as GroupLite | null };
    },
  });

  const { data: people } = useQuery({
    queryKey: ["dean-order-viewer-people", order?.created_by, order?.issued_by],
    enabled: !!order,
    queryFn: async (): Promise<ProfileLite[]> => {
      const ids = [...new Set([order?.created_by, order?.issued_by].filter((x): x is string => !!x))];
      if (!ids.length) return [];
      const { data } = await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids);
      return (data ?? []) as ProfileLite[];
    },
  });

  const { data: related } = useQuery({
    queryKey: ["dean-order-viewer-related", order?.student_id, order?.id],
    enabled: !!order?.student_id,
    queryFn: async (): Promise<OrderRow[]> => {
      const { data } = await supabase
        .from("student_orders")
        .select("id, order_number, order_type, status, order_date, effective_date, reason, notes, created_at, updated_at, issued_at, created_by, issued_by, file_url, student_id")
        .eq("student_id", order!.student_id)
        .neq("id", order!.id)
        .is("deleted_at", null)
        .order("order_date", { ascending: false });
      return (data ?? []) as OrderRow[];
    },
  });

  const studentName = student ? `${student.profile?.last_name ?? ""} ${student.profile?.first_name ?? ""}`.trim() || "Донишҷӯ" : "";
  const creator = order?.created_by ? people?.find(p => p.user_id === order.created_by) : undefined;
  const issuer = order?.issued_by ? people?.find(p => p.user_id === order.issued_by) : undefined;
  const preparedByName = issuer ? `${issuer.last_name ?? ""} ${issuer.first_name ?? ""}`.trim() : creator ? `${creator.last_name ?? ""} ${creator.first_name ?? ""}`.trim() : null;
  const signatoryName = issuer ? `${issuer.last_name ?? ""} ${issuer.first_name ?? ""}`.trim() : null;

  const docText = useMemo(() => {
    if (!order) return null;
    return buildOrderText(order, studentName || "Донишҷӯ", student?.student_id_number ?? "—", org?.grp?.name ?? "—", org?.fac?.name_tg ?? "—");
  }, [order, studentName, student, org]);

  const verifyPayload = orderId ? `${window.location.origin}/${base}/orders/${orderId}` : "";
  useEffect(() => {
    if (!verifyPayload) return;
    QRCode.toDataURL(verifyPayload, { margin: 1, width: 160 }).then(setQrDataUrl).catch(() => setQrDataUrl(null));
  }, [verifyPayload]);

  const loading = orderLoading || (!!order && !student) || (!!student && !org);

  const handleDownloadPdf = async () => {
    if (!order || !docText) return;
    setPdfBusy(true);
    try {
      await exportOrderPdf({
        orderNumber: order.order_number ?? "б/р",
        orderDate: fmtDateLong(order.order_date),
        statusLabel: STATUS_META[order.status]?.label ?? order.status,
        title: docText.title,
        points: docText.points,
        studentIdNumber: student?.student_id_number ?? "—",
        signatoryName: signatoryName ?? "—",
        signatoryTitle: "Ректор:",
        preparedByName,
        qrPayload: verifyPayload,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Хатои сохтани PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-4 py-6">
        <Skeleton className="h-9 w-40 rounded-xl" />
        <Skeleton className="h-[1100px] w-full rounded-2xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-3">
        <FileWarning className="h-10 w-10 mx-auto" style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Фармон ёфт нашуд</p>
        <button onClick={() => navigate(`/${base}/orders`)} className="text-[12.5px] font-semibold" style={{ color: PRIMARY }}>← Бозгашт ба рӯйхат</button>
      </div>
    );
  }

  const meta = ORDER_TYPE_META[order.order_type] ?? ORDER_TYPE_META.other;
  const st = STATUS_META[order.status] ?? { label: order.status, tone: "neutral" as const };
  const isDraft = order.status === "draft";
  const isFinal = order.status === "executed" || order.status === "archived";

  return (
    <div className="pb-16">
      {/* ── Панели болоӣ (бе чоп) ── */}
      <div className="no-print flex items-center justify-between gap-3 mb-5 flex-wrap">
        <button onClick={() => navigate(`/${base}/orders`)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold transition-colors hover:bg-[hsl(var(--accent))]"
          style={{ color: "hsl(var(--muted-foreground))" }}>
          <ArrowLeft className="h-4 w-4" />Бозгашт ба рӯйхати фармонҳо
        </button>
        <div className="flex items-center gap-2">
          <button onClick={() => window.print()}
            className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", color: "hsl(var(--foreground))" }}>
            <Printer className="h-3.5 w-3.5" />Чоп
          </button>
          <button onClick={handleDownloadPdf} disabled={pdfBusy}
            className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold text-white disabled:opacity-60" style={{ background: PRIMARY }}>
            {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}Боргирии PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6 items-start">

        {/* ── Ҳуҷҷати расмӣ (A4) ── */}
        <div id="order-document" className="mx-auto w-full" style={{ maxWidth: 780 }}>
          {order.file_url ? (
            <div className="rounded-lg overflow-hidden shadow-2xl" style={{ background: "white", border: "1px solid hsl(var(--border))" }}>
              <div className="no-print flex items-center gap-2 px-4 py-2.5 text-[11.5px] font-semibold" style={{ background: "hsl(243 75% 59% / 0.08)", color: PRIMARY }}>
                <Paperclip className="h-3.5 w-3.5" />Ҳуҷҷати аслии PDF замима шудааст
              </div>
              <iframe src={order.file_url} title="Ҳуҷҷати фармон" className="w-full" style={{ height: "1050px", border: "none" }} />
            </div>
          ) : (
            <div className="relative shadow-2xl" style={{ background: "white", color: "#111", minHeight: 1000, padding: "56px 56px 80px" }}>
              {isDraft && (
                <div className="no-print absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
                  <span style={{ fontSize: 120, fontWeight: 900, color: "rgba(217, 119, 6, 0.1)", transform: "rotate(-28deg)", letterSpacing: 8, whiteSpace: "nowrap" }}>ЛОИҲА</span>
                </div>
              )}

              <div className="flex items-center gap-3 pb-4" style={{ borderBottom: "2px solid #1a1a1a" }}>
                <img src="/logoUMS.jpg" alt="" className="h-10 w-10 rounded flex-shrink-0 object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                <div>
                  <p className="text-[15px] font-black" style={{ color: "#111" }}>{UNIVERSITY_NAME}</p>
                  <p className="text-[10.5px]" style={{ color: "#666" }}>Ҳуҷҷати расмии идорӣ</p>
                </div>
              </div>

              <div className="text-center pt-8 pb-1">
                <h1 className="text-[26px] font-black tracking-[0.15em]" style={{ color: "#111" }}>ФАРМОН</h1>
              </div>
              <div className="flex items-center justify-between text-[12px] pt-3 pb-1" style={{ color: "#333" }}>
                <span className="font-mono font-semibold">№ {order.order_number ?? "б/р"}</span>
                <span>{fmtDateLong(order.order_date)}</span>
              </div>
              <div className="text-center pb-6">
                <span className="inline-block text-[10.5px] font-bold px-3 py-1 rounded-full" style={{ background: STATUS_STYLE[st.tone].bg, color: STATUS_STYLE[st.tone].color }}>{st.label}</span>
              </div>

              {docText && (
                <>
                  <p className="text-[13.5px] font-bold leading-relaxed mb-6" style={{ color: "#111" }}>{docText.title}</p>
                  <p className="text-[12.5px] font-bold mb-3" style={{ color: "#111" }}>ФАРМОН МЕДИҲАМ:</p>
                  <ol className="space-y-3 mb-10">
                    {docText.points.map((p, i) => (
                      <li key={i} className="text-[12.5px] leading-relaxed flex gap-2" style={{ color: "#222" }}>
                        <span className="font-bold flex-shrink-0">{i + 1}.</span><span>{p}</span>
                      </li>
                    ))}
                  </ol>
                </>
              )}

              <div className="flex items-end justify-between gap-6 mt-16 flex-wrap">
                <div>
                  {isFinal || order.status === "issued" ? (
                    <div className="flex items-end gap-3">
                      <span className="text-[12px]" style={{ color: "#333" }}>Ректор:</span>
                      <span className="text-[12px] border-b border-dotted w-24" style={{ borderColor: "#999" }} />
                      <span className="text-[12.5px] font-bold" style={{ color: "#111" }}>{signatoryName ?? "—"}</span>
                    </div>
                  ) : (
                    <p className="text-[11.5px] italic" style={{ color: "#999" }}>Ҳанӯз ба тасдиқи расмӣ нарасидааст</p>
                  )}
                  {preparedByName && <p className="text-[10px] mt-2" style={{ color: "#999" }}>Тартиб дода шуд: {preparedByName}</p>}
                </div>
                {qrDataUrl && (
                  <div className="text-center flex-shrink-0">
                    <img src={qrDataUrl} alt="QR" className="h-16 w-16" />
                    <p className="text-[8px] mt-1" style={{ color: "#999" }}>Тасдиқи ҳаққонияти ҳуҷҷат</p>
                  </div>
                )}
              </div>
              <div className="mt-6 h-20 w-20 rounded-full flex items-center justify-center flex-shrink-0" style={{ border: "1.5px dashed #999" }}>
                <span className="text-[8px] text-center leading-tight" style={{ color: "#aaa" }}>ҶОИ<br />МУҲР</span>
              </div>

              <div className="absolute left-0 right-0 bottom-0 flex items-center justify-between px-14 py-3 text-[9px]" style={{ borderTop: "1px solid #e5e5e5", color: "#999" }}>
                <span>{UNIVERSITY_NAME} · Тавлид шуд: {new Date().toLocaleDateString("tg-TJ")}</span>
                <span>Саҳ. 1 / 1</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Sidebar (бе чоп) ── */}
        <div className="no-print space-y-4">
          {student && (
            <div className="rounded-2xl p-4" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
              <button onClick={() => navigate(`/${base}/students/${student.user_id}`)} className="w-full flex items-center gap-3 text-left group">
                <Avatar className="h-10 w-10 rounded-xl flex-shrink-0">
                  <AvatarFallback className="rounded-xl text-[12px] font-bold" style={{ background: meta.bg, color: meta.color }}>{initials(student.profile?.last_name, student.profile?.first_name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-[12.5px] font-bold truncate group-hover:opacity-70" style={{ color: "hsl(var(--foreground))" }}>{studentName}</p>
                  <p className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{student.student_id_number}</p>
                </div>
                <ExternalLink className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
              </button>
            </div>
          )}

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <ScrollText className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Гузариш</h3>
            </div>
            <div className="p-1.5">
              {org?.grp && <NavRow icon={Users} label={`Гурӯҳи ${org.grp.name}`} onClick={() => navigate(`/${base}/groups/${org.grp!.id}`)} />}
              {org?.fac && (
                <div className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl">
                  <Building2 className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  <span className="text-[12px] font-medium flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{org.fac.name_tg}</span>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <History className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Таърих / Audit Trail</h3>
            </div>
            <div className="p-4">
              <OrderHistory order={order} creator={creator} issuer={issuer} />
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <Paperclip className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Замимаҳо</h3>
            </div>
            <div className="p-3">
              {order.file_url ? (
                <a href={order.file_url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-colors hover:bg-[hsl(var(--accent)/0.5)]" style={{ background: "hsl(var(--muted)/0.5)" }}>
                  <span className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>Ҳуҷҷати аслӣ (PDF)</span>
                  <Download className="h-3.5 w-3.5 flex-shrink-0" style={{ color: PRIMARY }} />
                </a>
              ) : (
                <p className="text-[11.5px] italic px-1" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳуҷҷати замимашуда бор карда нашудааст</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="px-4 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
              <ScrollText className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <h3 className="text-[12.5px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Фармонҳои алоқаманди донишҷӯ</h3>
            </div>
            <div className="p-1.5">
              {!related || related.length === 0 ? (
                <p className="text-[11.5px] italic px-3 py-3" style={{ color: "hsl(var(--muted-foreground))" }}>Фармони дигар нест</p>
              ) : related.map(o => {
                const m = ORDER_TYPE_META[o.order_type] ?? ORDER_TYPE_META.other;
                return (
                  <button key={o.id} onClick={() => navigate(`/${base}/orders/${o.id}`)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors hover:bg-[hsl(var(--accent)/0.5)]">
                    <div className="h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: m.bg }}>
                      <m.icon className="h-3 w-3" style={{ color: m.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11.5px] font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{m.label}</p>
                      <p className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(o.order_date)}</p>
                    </div>
                    <ChevronRight className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavRow({ icon: Icon, label, onClick }: { icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition-colors hover:bg-[hsl(var(--accent)/0.5)]">
      <Icon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
      <span className="text-[12px] font-medium flex-1 truncate" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
      <ChevronRight className="h-3 w-3 flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }} />
    </button>
  );
}

function OrderHistory({ order, creator, issuer }: { order: OrderRow; creator?: ProfileLite; issuer?: ProfileLite }) {
  const creatorName = creator ? `${creator.last_name ?? ""} ${creator.first_name ?? ""}`.trim() : null;
  const issuerName = issuer ? `${issuer.last_name ?? ""} ${issuer.first_name ?? ""}`.trim() : null;
  const isFinal = order.status === "executed" || order.status === "archived";
  const steps = [
    { label: "Сохта шуд (лоиҳа)", at: order.created_at, who: creatorName, done: true, exact: true },
    { label: "Тасдиқ шуд", at: order.issued_at, who: issuerName, done: !!order.issued_at, exact: true },
    { label: order.status === "archived" ? "Бойгонӣ / бекор шуд" : "Иҷро шуд", at: isFinal ? order.updated_at : null, who: null, done: isFinal, exact: false },
  ];
  return (
    <div className="relative pl-5">
      <div className="absolute left-[5px] top-1.5 bottom-1.5 w-px" style={{ background: "hsl(var(--border))" }} />
      <div className="space-y-3.5">
        {steps.map((s, i) => (
          <div key={i} className="relative">
            <div className="absolute -left-5 top-0.5 h-2.5 w-2.5 rounded-full flex items-center justify-center" style={{ background: s.done ? PRIMARY : "hsl(var(--muted))", border: s.done ? "none" : "1px solid hsl(var(--border))" }}>
              {!s.done && <Circle className="h-1 w-1" fill="hsl(var(--muted-foreground))" style={{ color: "hsl(var(--muted-foreground))" }} />}
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[12px] font-semibold" style={{ color: s.done ? "hsl(var(--foreground))" : "hsl(var(--muted-foreground))" }}>{s.label}</p>
              {s.at && <span className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{fmtDate(s.at)}{!s.exact && " ~"}</span>}
            </div>
            {s.who && <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.who}</p>}
            {!s.done && !s.at && <p className="text-[11px] mt-0.5 italic" style={{ color: "hsl(var(--muted-foreground)/0.7)" }}>Ҳанӯз нарасидааст</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
