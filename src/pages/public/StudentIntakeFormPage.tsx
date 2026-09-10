import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle2, AlertTriangle, GraduationCap, Upload, FileCheck } from "lucide-react";

const DOCUMENT_TYPES: { value: string; label: string }[] = [
  { value: "passport", label: "Шиноснома" },
  { value: "certificate", label: "Атестат/Диплом" },
  { value: "photo", label: "Акс 3×4" },
  { value: "residence_certificate", label: "Маълумотномаи ҷои зист" },
  { value: "graduation_certificate", label: "Маълумотномаи хатм" },
  { value: "health_form38", label: "Маълумотномаи тиббӣ (форма 38)" },
];

const emptyForm = {
  email: "", first_name: "", last_name: "", middle_name: "", phone: "",
  birth_date: "", passport_number: "", address: "", citizenship: "TJ", pin: "", gender: "",
  previous_institution_name: "", previous_institution_type: "", previous_graduation_year: "",
  previous_education_level: "", certificate_number: "",
  residence_country: "TJ", residence_region: "", residence_district: "", residence_city_village: "",
  father_full_name: "", father_phone: "", father_occupation: "", father_workplace: "", father_status: "",
  mother_full_name: "", mother_phone: "", mother_occupation: "", mother_workplace: "", mother_status: "",
  family_size: "", birth_order: "", family_status: "",
};

type Ctx = { student_id_number: string; admission_year: number; course: number; group_name: string | null; faculty_name: string | null; specialty: string | null };

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export default function StudentIntakeFormPage() {
  const { token } = useParams<{ token: string }>();
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, string>>({});
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string).split(",")[1] ?? "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const uploadDoc = async (docType: string, file: File) => {
    if (!token) return;
    if (file.size > 8 * 1024 * 1024) {
      setLoadError(null);
      alert("Файл хеле калон аст (ҳадди аксар 8MB)");
      return;
    }
    setUploadingDoc(docType);
    try {
      const file_base64 = await fileToBase64(file);
      const url = `${SUPABASE_URL}/functions/v1/student-intake-upload-document`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
        body: JSON.stringify({ token, doc_type: docType, filename: file.name, mime_type: file.type, file_base64 }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error ?? "Хатогӣ ҳангоми боркунӣ");
        return;
      }
      setUploadedDocs((d) => ({ ...d, [docType]: file.name }));
    } catch {
      alert("Хатогии пайваст. Дубора кӯшиш кунед.");
    } finally {
      setUploadingDoc(null);
    }
  };

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const url = `${SUPABASE_URL}/functions/v1/student-intake-get?token=${encodeURIComponent(token)}`;
        const res = await fetch(url, { headers: { apikey: SUPABASE_KEY } });
        const json = await res.json();
        if (!res.ok) {
          setLoadError(json.error === "already_used" ? "Ин пайванд аллакай истифода шудааст." : (json.error ?? "Хатогӣ"));
        } else {
          setCtx(json);
        }
      } catch {
        setLoadError("Хатогии пайваст. Дубора кӯшиш кунед.");
      } finally {
        setLoading(false);
      }
    })();
  }, [token]);

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.email) return;
    setSubmitting(true);
    try {
      const url = `${SUPABASE_URL}/functions/v1/student-intake-submit`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
        body: JSON.stringify({ token, ...form }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoadError(json.error ?? "Хатогӣ");
        return;
      }
      setSubmitted(true);
    } catch {
      setLoadError("Хатогии пайваст. Дубора кӯшиш кунед.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-violet-600" /></div>;
  }

  if (loadError && !submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-3">
          <AlertTriangle className="h-10 w-10 mx-auto text-rose-500" />
          <p className="font-semibold text-slate-800">{loadError}</p>
          <p className="text-sm text-slate-500">Лутфан ба сабтхона муроҷиат кунед.</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 mx-auto text-emerald-500" />
          <p className="text-lg font-bold text-slate-800">Ташаккур!</p>
          <p className="text-sm text-slate-500">Маълумоти шумо ба сабтхона фиристода шуд. Онҳо баррасӣ карда, бо шумо тамос мегиранд.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4">
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="rounded-2xl p-5 text-white" style={{ background: "linear-gradient(135deg, hsl(255 55% 16%), hsl(265 65% 32%))" }}>
          <div className="flex items-center gap-2 mb-2"><GraduationCap className="h-5 w-5" /><span className="font-bold">SMART UMS — Сабти донишҷӯи нав</span></div>
          {ctx && (
            <p className="text-sm text-white/80">
              Рақами донишҷӯи шумо: <span className="font-mono font-bold text-white">{ctx.student_id_number}</span> ·
              {" "}{ctx.faculty_name} · {ctx.group_name} · {ctx.course}-курс{ctx.specialty ? ` · ${ctx.specialty}` : ""}
            </p>
          )}
          {ctx && (
            <p className="text-xs text-white/60 mt-1">
              Гурӯҳ, курс ва ихтисос аз тарафи сабтхона муайян шудаанд — тағйир додан лозим нест.
            </p>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <p className="font-bold text-slate-800">Маълумоти шахсӣ</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { label: "Email *", key: "email", type: "email" },
              { label: "Ном *", key: "first_name" },
              { label: "Насаб *", key: "last_name" },
              { label: "Номи падар", key: "middle_name" },
              { label: "Телефон", key: "phone" },
              { label: "Рӯзи таваллуд", key: "birth_date", type: "date" },
              { label: "Рақами шиноснома", key: "passport_number" },
              { label: "Шаҳрвандӣ", key: "citizenship" },
              { label: "ПИН / ИНН", key: "pin" },
            ].map((f) => (
              <div key={f.key}>
                <Label className="text-xs font-semibold text-slate-500">{f.label}</Label>
                <Input type={f.type ?? "text"} value={(form as any)[f.key]} onChange={(e) => set(f.key, e.target.value)} className="mt-1 h-9" />
              </div>
            ))}
            <div>
              <Label className="text-xs font-semibold text-slate-500">Ҷинс</Label>
              <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent><SelectItem value="male">Мард</SelectItem><SelectItem value="female">Зан</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs font-semibold text-slate-500">Суроға (кӯча, хона)</Label>
              <Input value={form.address} onChange={(e) => set("address", e.target.value)} className="mt-1 h-9" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <p className="font-bold text-slate-800">Таҳсилоти қаблӣ</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <Label className="text-xs font-semibold text-slate-500">Номи муассисаи хатмкарда</Label>
              <Input value={form.previous_institution_name} onChange={(e) => set("previous_institution_name", e.target.value)} className="mt-1 h-9" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Навъи муассиса</Label>
              <Select value={form.previous_institution_type} onValueChange={(v) => set("previous_institution_type", v)}>
                <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="school">Мактаб</SelectItem>
                  <SelectItem value="lyceum">Литсей</SelectItem>
                  <SelectItem value="college">Коллеҷ</SelectItem>
                  <SelectItem value="university">Донишгоҳ</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Соли хатм</Label>
              <Input type="number" value={form.previous_graduation_year} onChange={(e) => set("previous_graduation_year", e.target.value)} className="mt-1 h-9" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Рақами аттестат/шаҳодатнома</Label>
              <Input value={form.certificate_number} onChange={(e) => set("certificate_number", e.target.value)} className="mt-1 h-9" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <p className="font-bold text-slate-800">Ҷои зист</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-500">Вилоят/Шаҳр</Label>
              <Input placeholder="Вилояти Хатлон / ш. Душанбе" value={form.residence_region} onChange={(e) => set("residence_region", e.target.value)} className="mt-1 h-9" />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Ноҳия</Label>
              <Input placeholder="ноҳияи Фархор" value={form.residence_district} onChange={(e) => set("residence_district", e.target.value)} className="mt-1 h-9" />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs font-semibold text-slate-500">Деҳа/Ҷамоат</Label>
              <Input placeholder="деҳаи Ғалаба" value={form.residence_city_village} onChange={(e) => set("residence_city_village", e.target.value)} className="mt-1 h-9" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <p className="font-bold text-slate-800">Оила</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2"><Label className="text-xs font-semibold text-slate-500">Падар — ному насаб</Label><Input value={form.father_full_name} onChange={(e) => set("father_full_name", e.target.value)} className="mt-1 h-9" /></div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Ҳолати падар</Label>
              <Select value={form.father_status} onValueChange={(v) => set("father_status", v)}>
                <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent><SelectItem value="alive">Зинда</SelectItem><SelectItem value="deceased">Фавтида</SelectItem><SelectItem value="unknown">Номаълум</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs font-semibold text-slate-500">Телефони падар</Label><Input value={form.father_phone} onChange={(e) => set("father_phone", e.target.value)} className="mt-1 h-9" /></div>
            <div className="md:col-span-2"><Label className="text-xs font-semibold text-slate-500">Модар — ному насаб</Label><Input value={form.mother_full_name} onChange={(e) => set("mother_full_name", e.target.value)} className="mt-1 h-9" /></div>
            <div>
              <Label className="text-xs font-semibold text-slate-500">Ҳолати модар</Label>
              <Select value={form.mother_status} onValueChange={(v) => set("mother_status", v)}>
                <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                <SelectContent><SelectItem value="alive">Зинда</SelectItem><SelectItem value="deceased">Фавтида</SelectItem><SelectItem value="unknown">Номаълум</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs font-semibold text-slate-500">Телефони модар</Label><Input value={form.mother_phone} onChange={(e) => set("mother_phone", e.target.value)} className="mt-1 h-9" /></div>
            <div><Label className="text-xs font-semibold text-slate-500">Шумораи аъзои оила</Label><Input type="number" value={form.family_size} onChange={(e) => set("family_size", e.target.value)} className="mt-1 h-9" /></div>
            <div><Label className="text-xs font-semibold text-slate-500">Фарзанди чандум</Label><Input type="number" value={form.birth_order} onChange={(e) => set("birth_order", e.target.value)} className="mt-1 h-9" /></div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <p className="font-bold text-slate-800">Ҳуҷҷатҳо</p>
          <p className="text-xs text-slate-500 -mt-2">Аксҳо ё сканҳоро бор кунед (то 8MB, ҳар кадом).</p>
          {DOCUMENT_TYPES.map((dt) => (
            <div key={dt.value} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200">
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-slate-700">{dt.label}</p>
                <p className="text-[11px] text-slate-400 truncate">{uploadedDocs[dt.value] ?? "Бор карда нашудааст"}</p>
              </div>
              {uploadedDocs[dt.value] && <FileCheck className="h-4 w-4 text-emerald-500 flex-shrink-0" />}
              <label className="flex-shrink-0">
                <input
                  type="file" className="hidden" accept=".png,.jpg,.jpeg,.pdf,.webp" capture="environment"
                  disabled={uploadingDoc === dt.value}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDoc(dt.value, f); e.target.value = ""; }}
                />
                <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-semibold cursor-pointer bg-slate-100 text-slate-700">
                  {uploadingDoc === dt.value ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  {uploadedDocs[dt.value] ? "Иваз" : "Бор кардан"}
                </span>
              </label>
            </div>
          ))}
        </div>

        <Button disabled={submitting || !form.first_name || !form.last_name || !form.email} onClick={submit} className="w-full h-11 rounded-xl font-bold">
          {submitting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          Сабт кардан ва фиристодан ба сабтхона
        </Button>
      </div>
    </div>
  );
}
