import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { Save, Loader2 } from "lucide-react";
import { fetchSettings, upsertSetting, logSettingsAudit, fetchAcademicSnapshot, type AcademicSnapshot } from "../lib/api";
import { findLink } from "../registry/links";
import { SectionCard, Loading, ToggleRow, QuickLinkCard, fmtDate } from "./shared";

interface UniName { tg: string; ru: string }

export function InstitutionTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [uniName, setUniName] = useState<UniName>({ tg: "", ru: "" });
  const [uniNameUpdated, setUniNameUpdated] = useState<string | null>(null);
  const [nbThreshold, setNbThreshold] = useState(50);
  const [examBlock, setExamBlock] = useState(true);
  const [rectorApproval, setRectorApproval] = useState(true);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [snapshot, setSnapshot] = useState<AcademicSnapshot | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [settings, snap] = await Promise.all([
        fetchSettings(["university_name", "nb_threshold_pct", "exam_block_unverified_contract", "rector_approval_required", "registration_open"]),
        fetchAcademicSnapshot().catch(() => null),
      ]);
      const uni = settings.university_name?.value as UniName | undefined;
      if (uni) { setUniName(uni); setUniNameUpdated(settings.university_name.updated_at); }
      const nb = settings.nb_threshold_pct?.value as { value?: number } | undefined;
      if (nb?.value != null) setNbThreshold(nb.value);
      const eb = settings.exam_block_unverified_contract?.value as { enabled?: boolean } | undefined;
      if (eb) setExamBlock(!!eb.enabled);
      const ra = settings.rector_approval_required?.value as { expulsion?: boolean } | undefined;
      if (ra) setRectorApproval(!!ra.expulsion);
      const ro = settings.registration_open?.value as { enabled?: boolean } | undefined;
      if (ro) setRegistrationOpen(!!ro.enabled);
      setSnapshot(snap);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const saveUniName = async () => {
    setSaving("university_name");
    try {
      await upsertSetting("university_name", uniName, "Номи муассиса (бисёрзабона)");
      await logSettingsAudit("setting_updated", "university_name", { ...uniName });
      toast.success("Номи муассиса захира шуд");
      refresh();
    } catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); }
    finally { setSaving(null); }
  };

  const saveNbThreshold = async () => {
    setSaving("nb_threshold_pct");
    try {
      await upsertSetting("nb_threshold_pct", { value: nbThreshold }, "Ҳадди фоизи ғоибӣ барои НБ");
      await logSettingsAudit("setting_updated", "nb_threshold_pct", { value: nbThreshold });
      toast.success("Ҳадди НБ захира шуд");
      refresh();
    } catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); }
    finally { setSaving(null); }
  };

  const toggleExamBlock = async (v: boolean) => {
    setExamBlock(v);
    setSaving("exam_block_unverified_contract");
    try {
      await upsertSetting("exam_block_unverified_contract", { enabled: v }, "Манъи дастрасии имтиҳон барои шартномаи тасдиқнашуда");
      await logSettingsAudit("setting_updated", "exam_block_unverified_contract", { enabled: v });
      toast.success(v ? "Манъи имтиҳон фаъол шуд" : "Манъи имтиҳон хомӯш шуд");
    } catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); setExamBlock(!v); }
    finally { setSaving(null); }
  };

  const toggleRectorApproval = async (v: boolean) => {
    setRectorApproval(v);
    setSaving("rector_approval_required");
    try {
      await upsertSetting("rector_approval_required", { expulsion: v }, "Тасдиқи ректор барои хориҷкунӣ");
      await logSettingsAudit("setting_updated", "rector_approval_required", { expulsion: v });
      toast.success("Захира шуд");
    } catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); setRectorApproval(!v); }
    finally { setSaving(null); }
  };

  const toggleRegistrationOpen = async (v: boolean) => {
    setRegistrationOpen(v);
    setSaving("registration_open");
    try {
      await upsertSetting("registration_open", { enabled: v }, "Бақайдгирии донишҷӯён кушода/баста");
      await logSettingsAudit("setting_updated", "registration_open", { enabled: v });
      toast.success("Захира шуд");
    } catch (err) { toast.error(`Хато: ${err instanceof Error ? err.message : "Номаълум"}`); setRegistrationOpen(!v); }
    finally { setSaving(null); }
  };

  if (loading) return <Loading />;

  return (
    <div className="p-6 w-full space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <SectionCard title="Номи муассиса" subtitle={uniNameUpdated ? `Санаи навсозӣ: ${fmtDate(uniNameUpdated)}` : undefined}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
          <div>
            <p className="text-xs mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Тоҷикӣ</p>
            <input value={uniName.tg} onChange={e => setUniName(u => ({ ...u, tg: e.target.value }))}
              className="w-full text-sm rounded-lg border px-2.5 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
          <div>
            <p className="text-xs mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>Русӣ</p>
            <input value={uniName.ru} onChange={e => setUniName(u => ({ ...u, ru: e.target.value }))}
              className="w-full text-sm rounded-lg border px-2.5 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          </div>
        </div>
        <button onClick={saveUniName} disabled={saving === "university_name"} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
          {saving === "university_name" ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}Захира
        </button>
      </SectionCard>

      <SectionCard title="Сохтори таълимӣ (танҳо хониш)" subtitle="CRUD-и воқеӣ дар Тақвими академӣ — ин ҷо танҳо ҳолати ҷорӣ">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          <div className="rounded-lg p-3" style={{ background: "hsl(var(--muted))" }}>
            <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Соли таҳсили ҷорӣ</p>
            <p className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{snapshot?.currentYear?.name ?? "Муайян нашудааст"}</p>
          </div>
          <div className="rounded-lg p-3" style={{ background: "hsl(var(--muted))" }}>
            <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Семестри ҷорӣ</p>
            <p className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{snapshot?.currentSemester?.type ?? "Муайян нашудааст"}</p>
          </div>
          <div className="rounded-lg p-3" style={{ background: "hsl(var(--muted))" }}>
            <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Давраҳои рейтинги фаъол</p>
            <p className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{snapshot?.activeRatingPeriods ?? 0}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <QuickLinkCard link={findLink("calendar")!} />
          <QuickLinkCard link={findLink("rating-periods")!} />
        </div>
      </SectionCard>

      <SectionCard title="Ҳадди НБ" subtitle="Фоизи ғоибӣ, ки боиси НБ (набудани иҷозат) мешавад">
        <div className="flex items-center gap-2">
          <input type="number" min={0} max={100} value={nbThreshold} onChange={e => setNbThreshold(Number(e.target.value))}
            className="w-24 text-sm rounded-lg border px-2.5 py-2 bg-transparent" style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
          <span className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>%</span>
          <button onClick={saveNbThreshold} disabled={saving === "nb_threshold_pct"} className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg font-semibold disabled:opacity-50" style={{ background: "hsl(var(--primary))", color: "#fff" }}>
            {saving === "nb_threshold_pct" ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}Захира
          </button>
        </div>
      </SectionCard>

      <SectionCard title="Қоидаҳои дастрасӣ" subtitle="Ин танзимот воқеан ба системаи асосӣ таъсир мерасонанд">
        <div className="space-y-2">
          <ToggleRow
            label="Манъи имтиҳон барои шартномаи тасдиқнашуда"
            desc="Ҳангоми фаъол будан, донишҷӯёне, ки шартномаи молиявиашон тасдиқ нашудааст, ба имтиҳон дастрасӣ надоранд (санҷиши SQL: student_exam_eligible)"
            checked={examBlock} onChange={toggleExamBlock} dangerous
            enforcedBadge={{ text: "воқеан фаъол дар БД", color: "hsl(160 84% 39%)" }}
          />
          <ToggleRow
            label="Тасдиқи ректор барои хориҷкунӣ"
            desc="Хориҷкунии донишҷӯ бояд аз ҷониби ректор тасдиқ шавад"
            checked={rectorApproval} onChange={toggleRectorApproval}
            enforcedBadge={{ text: "ҳанӯз ба workflow пайваст нашудааст", color: "hsl(38 92% 50%)" }}
          />
          <ToggleRow
            label="Бақайдгирии донишҷӯён кушода аст"
            desc="Иҷозати интихоби фан ва бақайдгирӣ"
            checked={registrationOpen} onChange={toggleRegistrationOpen}
            enforcedBadge={{ text: "ҳанӯз ба workflow пайваст нашудааст", color: "hsl(38 92% 50%)" }}
          />
        </div>
      </SectionCard>
      </div>
    </div>
  );
}
