import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, initials } from "@/lib/utils";
import { confirmDialog } from "@/lib/confirmDialog";
import {
  UserPlus, KeyRound, Users, GraduationCap, UserX, BookOpen,
  Search, ChevronLeft, ChevronRight, Pencil, Loader2,
  Upload, FileCheck, FileX, FileClock, Trash2,
  QrCode, UserCog, Clock, CheckCheck, X, Copy,
} from "lucide-react";
import { toast } from "sonner";

const DOCUMENT_TYPES: { value: string; label: string }[] = [
  { value: "passport", label: "Шиноснома" },
  { value: "certificate", label: "Атестат/Диплом" },
  { value: "photo", label: "Акс 3×4" },
  { value: "residence_certificate", label: "Маълумотномаи ҳои зист" },
  { value: "graduation_certificate", label: "Маълумотномаи хатм" },
  { value: "health_form38", label: "Маълумотномаи тиббӣ (форма 38)" },
];

const DOC_STATUS_META: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  pending: { label: "Дар интизорӣ", color: "hsl(38 84% 38%)", bg: "hsl(38 92% 50% / 0.12)", icon: FileClock },
  verified: { label: "Тасдиқшуда", color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)", icon: FileCheck },
  rejected: { label: "Радшуда", color: "hsl(0 72% 44%)", bg: "hsl(0 78% 52% / 0.1)", icon: FileX },
};

const STATUS_OPTIONS = [
  { value: "", label: "Ҳама" }, { value: "active", label: "Фаъол" },
  { value: "graduated", label: "Хатмкарда" }, { value: "expelled", label: "Ихроҷшуда" },
  { value: "inactive", label: "Ғайрифаъол" },
];

const PAGE_SIZE = 15;

export default function RegistrarAdmissionPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [credentials, setCredentials] = useState<{ email: string; password: string } | null>(null);
  const [editingIntakeId, setEditingIntakeId] = useState<string | null>(null);

  // ── QR self-service intake ──
  const [chooserOpen, setChooserOpen] = useState(false);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrForm, setQrForm] = useState({ faculty_id: "", group_id: "", department_id: "", course: 1, study_form: "full_time", funding_type: "budget", admission_year: new Date().getFullYear(), education_level: "bachelor", specialty: "" });
  const [qrGenerating, setQrGenerating] = useState(false);
  const [qrResult, setQrResult] = useState<{ token: string; student_id_number: string } | null>(null);
  const [qrImage, setQrImage] = useState<string | null>(null);

  const emptyForm = {
    email: "", first_name: "", last_name: "", middle_name: "", phone: "",
    student_id_number: "", group_id: "", faculty_id: "", course: 1,
    study_form: "full_time", funding_type: "budget",
    admission_year: new Date().getFullYear(), birth_date: "", passport_number: "",
    address: "", citizenship: "", pin: "", specialty: "", education_level: "bachelor", department_id: "",
    gender: "", graduation_year: "", social_category: "none",
    // Таҳсилоти қаблӣ
    previous_institution_name: "", previous_institution_type: "", previous_graduation_year: "",
    previous_education_level: "", certificate_number: "",
    // Ҷои зист (structured)
    residence_country: "TJ", residence_region: "", residence_district: "", residence_city_village: "",
    // Падар
    father_full_name: "", father_phone: "", father_occupation: "", father_workplace: "", father_status: "",
    // Модар
    mother_full_name: "", mother_phone: "", mother_occupation: "", mother_workplace: "", mother_status: "",
    // Оила
    family_size: "", birth_order: "", family_status: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [studentDocs, setStudentDocs] = useState<any[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const { data: students = [], isLoading } = useQuery({
    queryKey: ["registrar-students", statusFilter],
    queryFn: async () => {
      let q = supabase
        .from("students")
        .select("id, user_id, student_id_number, course, status, created_at, study_form, funding_type, admission_year, birth_date, passport_number, address, citizenship, pin, specialty, education_level, department_id, gender, graduation_year, social_category, previous_institution_name, previous_institution_type, previous_graduation_year, previous_education_level, certificate_number, residence_country, residence_region, residence_district, residence_city_village, profile:profiles(first_name, last_name, middle_name, phone, email), group:groups(id, name), faculty:faculties(id, name_tg)")
        .order("created_at", { ascending: false });
      if (statusFilter) q = q.eq("status", statusFilter as any);
      const { data } = await q;
      return data ?? [];
    },
  });

  const { data: faculties = [] } = useQuery({
    queryKey: ["reg-faculties"],
    queryFn: async () => {
      const { data } = await supabase.from("faculties").select("id, name_tg").is("deleted_at", null);
      return data ?? [];
    },
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["reg-groups"],
    queryFn: async () => {
      const { data } = await supabase.from("groups").select("id, name, faculty_id").is("deleted_at", null).eq("is_active", true);
      return data ?? [];
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["reg-departments"],
    queryFn: async () => {
      const { data } = await supabase.from("departments").select("id, name_tg, faculty_id").is("deleted_at", null);
      return data ?? [];
    },
  });

  const filteredGroups = form.faculty_id ? (groups as any[]).filter((g) => g.faculty_id === form.faculty_id) : groups as any[];
  const filteredDepartments = form.faculty_id ? (departments as any[]).filter((d) => d.faculty_id === form.faculty_id) : departments as any[];
  const qrFilteredGroups = qrForm.faculty_id ? (groups as any[]).filter((g) => g.faculty_id === qrForm.faculty_id) : groups as any[];

  // Pending/submitted QR intake requests — polled instead of Realtime (no
  // new supabase_realtime publication migration needed for this feature).
  const { data: intakeRequests = [] } = useQuery({
    queryKey: ["registrar-intake-requests"],
    refetchInterval: 5000,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("student_intake_requests")
        .select("*, group:groups(name), faculty:faculties(name_tg)")
        .in("status", ["pending", "submitted"])
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });
  const submittedIntakeCount = (intakeRequests as any[]).filter((r) => r.status === "submitted").length;

  const generateQr = async () => {
    if (!qrForm.faculty_id || !qrForm.group_id || !qrForm.course) {
      toast.error("Факултет, гурӯҳ ва курсро интихоб кунед"); return;
    }
    setQrGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("student-intake-create", { body: qrForm });
      if (error) throw error;
      const result = data as { id: string; token: string; student_id_number: string };
      setQrResult(result);
      const url = `${window.location.origin}/intake/${result.token}`;
      const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 220 });
      setQrImage(dataUrl);
      qc.invalidateQueries({ queryKey: ["registrar-intake-requests"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally {
      setQrGenerating(false);
    }
  };

  const closeQrDialog = () => {
    setQrDialogOpen(false);
    setQrResult(null);
    setQrImage(null);
    setQrForm({ faculty_id: "", group_id: "", department_id: "", course: 1, study_form: "full_time", funding_type: "budget", admission_year: new Date().getFullYear(), education_level: "bachelor", specialty: "" });
  };

  const openFromIntake = (row: any) => {
    refreshDocs(null, row.id);
    setForm({
      ...emptyForm,
      email: row.email || "", first_name: row.first_name || "", last_name: row.last_name || "", middle_name: row.middle_name || "", phone: row.phone || "",
      student_id_number: row.student_id_number || "", group_id: row.group_id || "", faculty_id: row.faculty_id || "", department_id: row.department_id || "",
      course: row.course || 1, study_form: row.study_form || "full_time", funding_type: row.funding_type || "budget", education_level: row.education_level || "bachelor",
      admission_year: row.admission_year || new Date().getFullYear(), birth_date: row.birth_date || "", passport_number: row.passport_number || "",
      address: row.address || "", citizenship: row.citizenship || "", pin: row.pin || "", specialty: row.specialty || "", gender: row.gender || "",
      graduation_year: row.graduation_year ?? "", social_category: row.social_category || "none",
      previous_institution_name: row.previous_institution_name || "", previous_institution_type: row.previous_institution_type || "",
      previous_graduation_year: row.previous_graduation_year ?? "", previous_education_level: row.previous_education_level || "", certificate_number: row.certificate_number || "",
      residence_country: row.residence_country || "TJ", residence_region: row.residence_region || "", residence_district: row.residence_district || "", residence_city_village: row.residence_city_village || "",
      father_full_name: row.father_full_name || "", father_phone: row.father_phone || "", father_occupation: row.father_occupation || "", father_workplace: row.father_workplace || "", father_status: row.father_status || "",
      mother_full_name: row.mother_full_name || "", mother_phone: row.mother_phone || "", mother_occupation: row.mother_occupation || "", mother_workplace: row.mother_workplace || "", mother_status: row.mother_status || "",
      family_size: row.family_size ?? "", birth_order: row.birth_order ?? "", family_status: row.family_status || "",
    });
    setEditingId(null);
    setEditingUserId(null);
    setEditingIntakeId(row.id);
    setOpen(true);
  };

  const cancelIntake = async (id: string) => {
    const ok = await confirmDialog({
      title: "Дархости QR-ро бекор кунам?",
      description: "Пайванди QR дигар кор намекунад ва аз рӯйхат нест мешавад.",
      confirmText: "Ҳа, бекор кун",
      cancelText: "Не, монад",
    });
    if (!ok) return;
    const { error } = await (supabase as any).from("student_intake_requests").update({ status: "cancelled" }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Дархост бекор карда шуд");
    qc.invalidateQueries({ queryKey: ["registrar-intake-requests"] });
  };

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.student_id_number || !form.group_id || !form.faculty_id) {
      toast.error("Майдонҳои ҳатмиро пур кунед"); return;
    }
    setCreating(true);
    try {
      if (editingId && editingUserId) {
        const { error: profileErr } = await supabase.from("profiles").update({
          first_name: form.first_name,
          last_name: form.last_name,
          middle_name: form.middle_name,
          phone: form.phone,
        }).eq("user_id", editingUserId);
        if (profileErr) throw profileErr;

        const { error: studentErr } = await supabase.from("students").update({
          student_id_number: form.student_id_number,
          group_id: form.group_id,
          faculty_id: form.faculty_id,
          department_id: form.department_id || null,
          course: form.course,
          study_form: form.study_form as any,
          funding_type: form.funding_type as any,
          education_level: form.education_level as any,
          admission_year: form.admission_year,
          birth_date: form.birth_date || null,
          passport_number: form.passport_number,
          address: form.address,
          citizenship: form.citizenship,
          pin: form.pin,
          specialty: form.specialty,
          gender: form.gender || null,
          graduation_year: form.graduation_year ? Number(form.graduation_year) : null,
          social_category: (form.social_category || "none") as any,
          previous_institution_name: form.previous_institution_name || null,
          previous_institution_type: (form.previous_institution_type || null) as any,
          previous_graduation_year: form.previous_graduation_year ? Number(form.previous_graduation_year) : null,
          previous_education_level: form.previous_education_level || null,
          certificate_number: form.certificate_number || null,
          residence_country: form.residence_country || null,
          residence_region: form.residence_region || null,
          residence_district: form.residence_district || null,
          residence_city_village: form.residence_city_village || null,
        } as any).eq("id", editingId);
        if (studentErr) throw studentErr;

        const { error: famErr } = await supabase.from("student_family_info" as any).upsert({
          student_id: editingId,
          father_full_name: form.father_full_name || null,
          father_phone: form.father_phone || null,
          father_occupation: form.father_occupation || null,
          father_workplace: form.father_workplace || null,
          father_status: (form.father_status || null) as any,
          mother_full_name: form.mother_full_name || null,
          mother_phone: form.mother_phone || null,
          mother_occupation: form.mother_occupation || null,
          mother_workplace: form.mother_workplace || null,
          mother_status: (form.mother_status || null) as any,
          family_size: form.family_size ? Number(form.family_size) : null,
          birth_order: form.birth_order ? Number(form.birth_order) : null,
          family_status: form.family_status || null,
        } as any, { onConflict: "student_id" });
        if (famErr) throw famErr;

        toast.success("Маълумоти донишҷӯ навсозӣ шуд");
      } else {
        if (!form.email) {
          toast.error("Майдони email ҳатмӣ аст"); return;
        }
        const { data, error } = await supabase.functions.invoke("admin-create-student", { body: form });
        if (error) throw error;
        const result = data as { temp_password: string; email: string; student_id: string };

        if (form.father_full_name || form.mother_full_name || form.family_size) {
          await supabase.from("student_family_info" as any).insert({
            student_id: result.student_id,
            father_full_name: form.father_full_name || null,
            father_phone: form.father_phone || null,
            father_occupation: form.father_occupation || null,
            father_workplace: form.father_workplace || null,
            father_status: (form.father_status || null) as any,
            mother_full_name: form.mother_full_name || null,
            mother_phone: form.mother_phone || null,
            mother_occupation: form.mother_occupation || null,
            mother_workplace: form.mother_workplace || null,
            mother_status: (form.mother_status || null) as any,
            family_size: form.family_size ? Number(form.family_size) : null,
            birth_order: form.birth_order ? Number(form.birth_order) : null,
            family_status: form.family_status || null,
          } as any);
        }

        if (editingIntakeId) {
          await (supabase as any).from("student_intake_requests").update({
            status: "confirmed", confirmed_by: user?.id ?? null, confirmed_at: new Date().toISOString(),
            confirmed_student_id: result.student_id,
          }).eq("id", editingIntakeId);
          // Re-point any documents the student uploaded during intake (tied
          // to intake_request_id, student_id NULL) to the real new student.
          await (supabase as any).from("student_documents")
            .update({ student_id: result.student_id })
            .eq("intake_request_id", editingIntakeId);
          qc.invalidateQueries({ queryKey: ["registrar-intake-requests"] });
        }

        setCredentials({ email: result.email, password: result.temp_password });
        toast.success("Донишҷӯ сохта шуд");
      }
      closeDialog();
      qc.invalidateQueries({ queryKey: ["registrar-students"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    } finally { setCreating(false); }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      const { error } = await supabase.from("students").update({ status: newStatus as any }).eq("id", id);
      if (error) throw error;
      toast.success("Ҳолат навсозӣ шуд");
      qc.invalidateQueries({ queryKey: ["registrar-students"] });
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    }
  };

  const refreshDocs = async (studentId?: string | null, intakeId?: string | null) => {
    let q = supabase.from("student_documents" as any).select("*");
    q = studentId ? q.eq("student_id", studentId) : q.eq("intake_request_id", intakeId);
    const { data: docs } = await q;
    setStudentDocs(docs ?? []);
  };

  const uploadDocument = async (docType: string, file: File) => {
    if (!editingId || !editingUserId) return;
    setUploadingDoc(docType);
    try {
      const path = `${editingUserId}/${docType}_${Date.now()}_${file.name}`;
      const { error: upErr } = await supabase.storage.from("student-documents").upload(path, file, { upsert: false });
      if (upErr) throw upErr;

      const { data: existingDoc } = await supabase.from("student_documents" as any)
        .select("id").eq("student_id", editingId).eq("doc_type", docType).maybeSingle();
      const docPayload = {
        student_id: editingId,
        doc_type: docType as any,
        file_path: path,
        original_filename: file.name,
        mime_type: file.type,
        status: "pending",
      };
      const { error: rowErr } = existingDoc
        ? await supabase.from("student_documents" as any).update(docPayload as any).eq("id", (existingDoc as any).id)
        : await supabase.from("student_documents" as any).insert(docPayload as any);
      if (rowErr) throw rowErr;

      toast.success("Ҳуҷҷат бор карда шуд");
      await refreshDocs(editingId);
    } catch (e: any) {
      toast.error(e.message ?? "Хато ҳангоми боркунӣ");
    } finally {
      setUploadingDoc(null);
    }
  };

  const setDocStatus = async (doc: any, status: "verified" | "rejected") => {
    try {
      const { error } = await supabase.from("student_documents" as any).update({
        status, verified_at: new Date().toISOString(),
      } as any).eq("id", doc.id);
      if (error) throw error;
      await refreshDocs(doc.student_id, doc.intake_request_id);
      toast.success(status === "verified" ? "Тасдиқ шуд" : "Рад шуд");
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    }
  };

  const deleteDocument = async (doc: any) => {
    try {
      await supabase.storage.from("student-documents").remove([doc.file_path]);
      const { error } = await supabase.from("student_documents" as any).delete().eq("id", doc.id);
      if (error) throw error;
      await refreshDocs(doc.student_id, doc.intake_request_id);
      toast.success("Ҳуҷҷат нест карда шуд");
    } catch (e: any) {
      toast.error(e.message ?? "Хато рӯй дод");
    }
  };

  const openEdit = async (s: any) => {
    const { data: fam } = await supabase
      .from("student_family_info" as any).select("*").eq("student_id", s.id).maybeSingle() as { data: any };
    const { data: docs } = await supabase
      .from("student_documents" as any).select("*").eq("student_id", s.id);
    setStudentDocs(docs ?? []);
    setForm({
      email: s.profile?.email || "",
      first_name: s.profile?.first_name || "",
      last_name: s.profile?.last_name || "",
      middle_name: s.profile?.middle_name || "",
      phone: s.profile?.phone || "",
      student_id_number: s.student_id_number || "",
      group_id: s.group?.id || "",
      faculty_id: s.faculty?.id || "",
      department_id: s.department_id || "",
      course: s.course || 1,
      study_form: s.study_form || "full_time",
      funding_type: s.funding_type || "budget",
      education_level: s.education_level || "bachelor",
      admission_year: s.admission_year || new Date().getFullYear(),
      birth_date: s.birth_date || "",
      passport_number: s.passport_number || "",
      address: s.address || "",
      citizenship: s.citizenship || "",
      pin: s.pin || "",
      specialty: s.specialty || "",
      gender: s.gender || "",
      graduation_year: s.graduation_year ?? "",
      social_category: s.social_category || "none",
      previous_institution_name: s.previous_institution_name || "",
      previous_institution_type: s.previous_institution_type || "",
      previous_graduation_year: s.previous_graduation_year ?? "",
      previous_education_level: s.previous_education_level || "",
      certificate_number: s.certificate_number || "",
      residence_country: s.residence_country || "TJ",
      residence_region: s.residence_region || "",
      residence_district: s.residence_district || "",
      residence_city_village: s.residence_city_village || "",
      father_full_name: fam?.father_full_name || "",
      father_phone: fam?.father_phone || "",
      father_occupation: fam?.father_occupation || "",
      father_workplace: fam?.father_workplace || "",
      father_status: fam?.father_status || "",
      mother_full_name: fam?.mother_full_name || "",
      mother_phone: fam?.mother_phone || "",
      mother_occupation: fam?.mother_occupation || "",
      mother_workplace: fam?.mother_workplace || "",
      mother_status: fam?.mother_status || "",
      family_size: fam?.family_size ?? "",
      birth_order: fam?.birth_order ?? "",
      family_status: fam?.family_status || "",
    });
    setEditingId(s.id);
    setEditingUserId(s.user_id);
    setOpen(true);
  };

  const closeDialog = () => {
    setOpen(false);
    setForm(emptyForm);
    setEditingId(null);
    setEditingUserId(null);
    setEditingIntakeId(null);
    setStudentDocs([]);
  };

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));

  const all = students as any[];
  const total = all.length;
  const active = all.filter((s) => s.status === "active").length;
  const graduated = all.filter((s) => s.status === "graduated").length;
  const expelled = all.filter((s) => s.status === "expelled").length;

  const filtered = all.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      `${s.profile?.last_name ?? ""} ${s.profile?.first_name ?? ""}`.toLowerCase().includes(q) ||
      String(s.student_id_number ?? "").toLowerCase().includes(q) ||
      String(s.group?.name ?? "").toLowerCase().includes(q) ||
      String(s.faculty?.name_tg ?? "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pagedRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const statusLabel = (s: string) => {
    if (s === "active") return "Фаъол";
    if (s === "graduated") return "Хатмкарда";
    if (s === "expelled") return "Ихроҷшуда";
    if (s === "inactive") return "Ғайрифаъол";
    return s;
  };

  const statusStyle = (s: string) => {
    if (s === "active") return { background: "hsl(160 70% 36% / 0.12)", color: "hsl(160 68% 30%)" };
    if (s === "graduated") return { background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" };
    if (s === "expelled") return { background: "hsl(0 78% 52% / 0.1)", color: "hsl(0 72% 44%)" };
    return { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" };
  };

  const mainStats = [
    { label: "Ҳамаи донишҷӯён", value: total, icon: Users, color: "hsl(217 80% 48%)", bg: "hsl(217 91% 60% / 0.12)" },
    { label: "Фаъол", value: active, icon: BookOpen, color: "hsl(160 68% 30%)", bg: "hsl(160 70% 36% / 0.12)" },
    { label: "Хатмкарда", value: graduated, icon: GraduationCap, color: "hsl(258 76% 50%)", bg: "hsl(258 83% 58% / 0.12)" },
    { label: "Ихроҷшуда", value: expelled, icon: UserX, color: "hsl(346 74% 48%)", bg: "hsl(346 74% 58% / 0.12)" },
  ];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight" style={{ color: "hsl(var(--foreground))" }}>Рӯйхати донишҷӯён</h1>
          <p className="text-[13px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Қабул ва идоракунии донишҷӯён</p>
        </div>
        <Button
          className="h-9 px-4 rounded-xl gap-1.5 font-semibold text-[12.5px]"
          onClick={() => setChooserOpen(true)}
        >
          <UserPlus className="h-4 w-4" />
          Донишҷӯи нав
        </Button>
      </div>

      {/* QR intake requests needing attention */}
      {(intakeRequests as any[]).length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
          <div className="px-5 py-3.5 flex items-center gap-2" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
            <QrCode className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            <h3 className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Дархостҳои QR</h3>
            {submittedIntakeCount > 0 && (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-lg text-white" style={{ background: "hsl(346 74% 48%)" }}>
                {submittedIntakeCount} даркорӣ баррасӣ
              </span>
            )}
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {(intakeRequests as any[]).map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-5 py-3 flex-wrap">
                <div className="min-w-[160px]">
                  <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    {r.first_name || r.last_name ? `${r.last_name ?? ""} ${r.first_name ?? ""}`.trim() : "— ҳанӯз пур накардааст"}
                  </p>
                  <p className="text-[10.5px] font-mono" style={{ color: "hsl(var(--muted-foreground))" }}>{r.student_id_number}</p>
                </div>
                <div className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>{r.faculty?.name_tg} · {r.group?.name} · {r.course}-курс</div>
                <span
                  className="flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-lg"
                  style={r.status === "submitted" ? { background: "hsl(346 74% 58% / 0.12)", color: "hsl(346 74% 48%)" } : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}
                >
                  {r.status === "submitted" ? <><CheckCheck className="h-3 w-3" />Донишҷӯ фиристод</> : <><Clock className="h-3 w-3" />Дар интизори студент</>}
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  {r.status === "submitted" && (
                    <Button size="sm" className="h-7 px-2.5 rounded-lg text-[11px]" onClick={() => openFromIntake(r)}>Баррасӣ</Button>
                  )}
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0 rounded-lg" onClick={() => cancelIntake(r.id)}>
                    <X className="h-3.5 w-3.5" style={{ color: "hsl(0 72% 44%)" }} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {mainStats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 rounded-2xl" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
            <div className="h-9 w-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: s.bg }}>
              <s.icon style={{ width: 16, height: 16, color: s.color }} strokeWidth={2} />
            </div>
            <div>
              <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "hsl(var(--foreground))" }}>{s.value}</p>
              <p className="text-[11px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Main List Card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3" style={{ borderBottom: "1px solid hsl(var(--border))" }}>
          <h3 className="text-[14px] font-bold flex items-center gap-2" style={{ color: "hsl(var(--foreground))" }}>
            <Users className="h-4 w-4" style={{ color: "hsl(var(--muted-foreground))" }} />
            Донишҷӯён
            <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-lg" style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }}>{filtered.length}</span>
          </h3>
          <div className="flex flex-col sm:flex-row gap-2 flex-wrap items-start sm:items-center w-full sm:w-auto">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
              <Input
                className="pl-9 h-9 w-full sm:w-[220px] rounded-xl text-[13px]"
                placeholder="Ном, ID, гурӯҳ..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  onClick={() => { setStatusFilter(o.value); setPage(1); }}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-all",
                    statusFilter === o.value
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-transparent"
                  )}
                  style={statusFilter === o.value ? undefined : { color: "hsl(var(--muted-foreground))", background: "hsl(var(--muted))" }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Боргузорӣ...</div>
        ) : pagedRows.length === 0 ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Users className="h-8 w-8" style={{ color: "hsl(var(--muted-foreground))" }} />
            <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ёфт нашуд</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {pagedRows.map((s: any) => (
              <div
                key={s.id}
                className="flex items-center gap-3.5 px-5 py-3.5 transition-colors flex-wrap cursor-pointer"
                onClick={() => openEdit(s)}
                onMouseEnter={(e) => { e.currentTarget.style.background = "hsl(var(--accent)/0.4)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <Avatar className="h-9 w-9 flex-shrink-0">
                  <AvatarFallback className="text-[11px] font-bold" style={{ background: "hsl(217 91% 60% / 0.12)", color: "hsl(217 80% 48%)" }}>
                    {initials(s.profile?.first_name, s.profile?.last_name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-[140px]">
                  <Link
                    to={`/registrar/students/${s.user_id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-[13px] font-semibold hover:underline"
                    style={{ color: "hsl(var(--foreground))" }}
                  >
                    {s.profile?.last_name} {s.profile?.first_name}
                  </Link>
                  <p className="text-[10.5px] font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>{s.student_id_number}</p>
                </div>

                <div className="hidden sm:flex items-center px-2.5 py-1 rounded-lg" style={{ background: "hsl(var(--muted))" }}>
                  <span className="text-[11.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{s.group?.name || "—"}</span>
                </div>

                <div className="hidden md:block text-[12px] font-semibold truncate max-w-[160px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {s.faculty?.name_tg || "—"}
                </div>

                <div className="hidden sm:block text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {s.course}-курс
                </div>

                <div className="flex items-center gap-2.5 ml-auto" onClick={(e) => e.stopPropagation()}>
                  <Badge className="font-semibold rounded-lg text-[10px] border-0" style={statusStyle(s.status)}>
                    {statusLabel(s.status)}
                  </Badge>
                  <Select value={s.status} onValueChange={(v) => updateStatus(s.id, v)}>
                    <SelectTrigger className="w-[124px] h-8 rounded-xl text-[12px] font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Фаъол</SelectItem>
                      <SelectItem value="graduated">Хатмкарда</SelectItem>
                      <SelectItem value="expelled">Ихроҷшуда</SelectItem>
                      <SelectItem value="inactive">Ғайрифаъол</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-xl gap-1.5 font-semibold text-[12px] h-8"
                    onClick={() => openEdit(s)}
                  >
                    <Pencil className="h-3 w-3" />
                    Ислоҳ
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3.5 flex items-center justify-between" style={{ borderTop: "1px solid hsl(var(--border))" }}>
            <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{filtered.length} донишҷӯ · Саҳифа {page} / {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="rounded-xl w-8 h-8 p-0" disabled={page >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Chooser: fill in myself vs. QR self-service */}
      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader><DialogTitle>Донишҷӯи навро чӣ тавр сабт мекунед?</DialogTitle></DialogHeader>
          <div className="grid grid-cols-1 gap-3 pt-1">
            <button
              type="button"
              className="flex items-center gap-3 p-4 rounded-xl text-left transition-colors hover:opacity-90"
              style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}
              onClick={() => { setChooserOpen(false); setForm(emptyForm); setEditingId(null); setEditingUserId(null); setEditingIntakeId(null); setOpen(true); }}
            >
              <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(217 91% 60% / 0.12)" }}>
                <UserCog className="h-5 w-5" style={{ color: "hsl(217 80% 48%)" }} />
              </div>
              <div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Худам пур мекунам</p>
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Форма ва маълумоти донишҷӯро худатон ворид мекунед</p>
              </div>
            </button>
            <button
              type="button"
              className="flex items-center gap-3 p-4 rounded-xl text-left transition-colors hover:opacity-90"
              style={{ border: "1px solid hsl(var(--border))", background: "hsl(var(--muted)/0.4)" }}
              onClick={() => { setChooserOpen(false); setQrDialogOpen(true); }}
            >
              <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "hsl(258 83% 58% / 0.12)" }}>
                <QrCode className="h-5 w-5" style={{ color: "hsl(258 76% 50%)" }} />
              </div>
              <div>
                <p className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Тавассути QR</p>
                <p className="text-[11.5px]" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ бо телефони худ QR-ро скан мекунад ва худаш пур мекунад</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* QR generation dialog */}
      <Dialog open={qrDialogOpen} onOpenChange={(v) => !v && closeQrDialog()}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader><DialogTitle>Тавлиди QR барои донишҷӯи нав</DialogTitle></DialogHeader>
          {!qrResult ? (
            <div className="space-y-3 pt-1">
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Факултет *</Label>
                <Select value={qrForm.faculty_id} onValueChange={(v) => setQrForm((f) => ({ ...f, faculty_id: v, group_id: "" }))}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{(faculties as any[]).map((f) => <SelectItem key={f.id} value={f.id}>{f.name_tg}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Гурӯҳ *</Label>
                <Select value={qrForm.group_id} onValueChange={(v) => setQrForm((f) => ({ ...f, group_id: v }))}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>{qrFilteredGroups.map((g: any) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Курс *</Label>
                  <Input type="number" value={qrForm.course} onChange={(e) => setQrForm((f) => ({ ...f, course: Number(e.target.value) }))} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли қабул *</Label>
                  <Input type="number" value={qrForm.admission_year} onChange={(e) => setQrForm((f) => ({ ...f, admission_year: Number(e.target.value) }))} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ихтисос</Label>
                <Input value={qrForm.specialty} onChange={(e) => setQrForm((f) => ({ ...f, specialty: e.target.value }))} className="mt-1 h-9 rounded-lg text-[13px]" placeholder="Масалан: Информатика ва барномасозӣ" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
                  <Select value={qrForm.study_form} onValueChange={(v) => setQrForm((f) => ({ ...f, study_form: v }))}>
                    <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full_time">Рӯзона</SelectItem><SelectItem value="part_time">Ғоибона</SelectItem>
                      <SelectItem value="evening">Шабона</SelectItem><SelectItem value="distance">Фосилавӣ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Асоси маблағ</Label>
                  <Select value={qrForm.funding_type} onValueChange={(v) => setQrForm((f) => ({ ...f, funding_type: v }))}>
                    <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="budget">Буҷетӣ</SelectItem><SelectItem value="contract">Шартномавӣ</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <Button className="w-full h-10 rounded-xl gap-1.5" onClick={generateQr} disabled={qrGenerating}>
                {qrGenerating && <Loader2 className="h-4 w-4 animate-spin" />}
                <QrCode className="h-4 w-4" />
                Тавлид кардан
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 pt-1 pb-2">
              {qrImage && <img src={qrImage} alt="QR" className="rounded-xl border" style={{ borderColor: "hsl(var(--border))" }} />}
              <p className="text-[12.5px] font-mono font-bold" style={{ color: "hsl(var(--foreground))" }}>{qrResult.student_id_number}</p>
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" style={{ color: "hsl(var(--muted-foreground))" }} />
                <p className="text-[12px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  {(intakeRequests as any[]).find((r) => r.token === qrResult.token)?.status === "submitted"
                    ? "Донишҷӯ маълумот фиристод — дар рӯйхати поён барраси кунед"
                    : "Дар интизори он ки донишҷӯ скан ва пур кунад…"}
                </p>
              </div>
              <Button variant="outline" className="rounded-xl gap-1.5 text-[12px] h-8" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/intake/${qrResult.token}`)}>
                <Copy className="h-3.5 w-3.5" />Нусхабардории пайванд
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={closeDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingId ? "Таҳрири донишҷӯ" : editingIntakeId ? "Баррасӣ ва тасдиқи дархости QR" : "Донишҷӯи нав қайд кардан"}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="main" className="pt-1">
            <TabsList className="grid grid-cols-5 h-auto">
              <TabsTrigger value="main" className="text-[11.5px]">Асосӣ</TabsTrigger>
              <TabsTrigger value="prior_edu" className="text-[11.5px]">Таҳсилот</TabsTrigger>
              <TabsTrigger value="residence" className="text-[11.5px]">Ҷои зист</TabsTrigger>
              <TabsTrigger value="family" className="text-[11.5px]">Оила</TabsTrigger>
              <TabsTrigger value="docs" disabled={!editingId && !editingIntakeId} className="text-[11.5px]">Ҳуҷҷатҳо</TabsTrigger>
            </TabsList>

            {/* ── Асосӣ ── */}
            <TabsContent value="main" className="grid grid-cols-2 gap-3 pt-3">
              {[
                { label: "Электронная почта *", key: "email", type: "email", disabled: !!editingId, full: true },
                { label: "Ном *", key: "first_name" },
                { label: "Насаб *", key: "last_name" },
                { label: "Номи падар", key: "middle_name" },
                { label: "Телефон", key: "phone" },
                { label: "Шумораи донишҷӯ *", key: "student_id_number" },
                { label: "Соли қабул *", key: "admission_year", type: "number" },
                { label: "Курс *", key: "course", type: "number" },
                { label: "Рӯзи таваллуд", key: "birth_date", type: "date" },
                { label: "Рақами шиноснома", key: "passport_number" },
                { label: "Шаҳрвандӣ", key: "citizenship" },
                { label: "ПИН / ИНН", key: "pin" },
                { label: "Суроға (кӯча/хона)", key: "address", full: true },
                { label: "Ихтисос", key: "specialty", full: true },
              ].map((f) => (
                <div key={f.key} className={f.full ? "col-span-2" : undefined}>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{f.label}</Label>
                  <Input
                    disabled={f.disabled}
                    type={f.type ?? "text"}
                    value={(form as any)[f.key]}
                    onChange={(e) => set(f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                    className="mt-1 h-9 rounded-lg text-[13px]"
                  />
                </div>
              ))}
              {[
                {
                  label: "Факултет *", key: "faculty_id",
                  options: (faculties as any[]).map((f) => ({ value: f.id, label: f.name_tg })),
                  onChange: (v: string) => { set("faculty_id", v); set("group_id", ""); },
                },
                {
                  label: "Гурӯҳ *", key: "group_id",
                  options: filteredGroups.map((g: any) => ({ value: g.id, label: g.name })),
                  onChange: (v: string) => set("group_id", v),
                },
                {
                  label: "Кафедра", key: "department_id",
                  options: filteredDepartments.map((d: any) => ({ value: d.id, label: d.name_tg })),
                  onChange: (v: string) => set("department_id", v),
                },
              ].map((sel) => (
                <div key={sel.key}>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>{sel.label}</Label>
                  <Select value={(form as any)[sel.key]} onValueChange={sel.onChange}>
                    <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]">
                      <SelectValue placeholder="Интихоб кунед" />
                    </SelectTrigger>
                    <SelectContent>
                      {sel.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ))}
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷинс</Label>
                <Select value={form.gender} onValueChange={(v) => set("gender", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Мард</SelectItem>
                    <SelectItem value="female">Зан</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Дараҷаи таҳсилот</Label>
                <Select value={form.education_level} onValueChange={(v) => set("education_level", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bachelor">Бакалавр</SelectItem>
                    <SelectItem value="master">Магистр</SelectItem>
                    <SelectItem value="phd">PhD / Доктор</SelectItem>
                    <SelectItem value="specialist">Мутахассис</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли хатми интизорӣ</Label>
                <Input
                  type="number"
                  value={form.graduation_year}
                  onChange={(e) => set("graduation_year", e.target.value)}
                  className="mt-1 h-9 rounded-lg text-[13px]"
                />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Категорияи иҷтимоӣ</Label>
                <Select value={form.social_category} onValueChange={(v) => set("social_category", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Мавҷуд нест</SelectItem>
                    <SelectItem value="half_orphan">Ятими нопурра</SelectItem>
                    <SelectItem value="orphan">Ятим</SelectItem>
                    <SelectItem value="disabled">Маъюб</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шакли таҳсил</Label>
                <Select value={form.study_form} onValueChange={(v) => set("study_form", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Рӯзона</SelectItem>
                    <SelectItem value="part_time">Ғоибона</SelectItem>
                    <SelectItem value="evening">Шабона</SelectItem>
                    <SelectItem value="distance">Фосилавӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Асоси маблағ</Label>
                <Select value={form.funding_type} onValueChange={(v) => set("funding_type", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="budget">Буҷетӣ</SelectItem>
                    <SelectItem value="contract">Шартномавӣ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </TabsContent>

            {/* ── Таҳсилоти қаблӣ ── */}
            <TabsContent value="prior_edu" className="grid grid-cols-2 gap-3 pt-3">
              <div className="col-span-2">
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Номи муассисаи хатмкарда</Label>
                <Input value={form.previous_institution_name} onChange={(e) => set("previous_institution_name", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Навъи муассиса</Label>
                <Select value={form.previous_institution_type} onValueChange={(v) => set("previous_institution_type", v)}>
                  <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="school">Мактаб</SelectItem>
                    <SelectItem value="lyceum">Литсей</SelectItem>
                    <SelectItem value="college">Коллеҷ</SelectItem>
                    <SelectItem value="university">Донишгоҳ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Соли хатм</Label>
                <Input type="number" value={form.previous_graduation_year} onChange={(e) => set("previous_graduation_year", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Сатҳи таҳсил</Label>
                <Input value={form.previous_education_level} onChange={(e) => set("previous_education_level", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Рақами аттестат/диплом</Label>
                <Input value={form.certificate_number} onChange={(e) => set("certificate_number", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
            </TabsContent>

            {/* ── Ҷои зист (structured) ── */}
            <TabsContent value="residence" className="grid grid-cols-2 gap-3 pt-3">
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Кишвар</Label>
                <Input value={form.residence_country} onChange={(e) => set("residence_country", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вилоят/Шаҳр</Label>
                <Input placeholder="Вилояти Хатлон / ш. Душанбе" value={form.residence_region} onChange={(e) => set("residence_region", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ноҳия</Label>
                <Input placeholder="ноҳияи Фархор" value={form.residence_district} onChange={(e) => set("residence_district", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <div>
                <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Деҳа/Ҷамоат</Label>
                <Input placeholder="деҳаи Ғалаба" value={form.residence_city_village} onChange={(e) => set("residence_city_village", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
              </div>
              <p className="col-span-2 text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                Кӯча/хона дар "Суроға" (сабти Асосӣ) сабт мешавад. Ин 4 майдон барои ҳисоби масофа/AI-и Dormitory Priority истифода мешаванд.
              </p>
            </TabsContent>

            {/* ── Оила ── */}
            <TabsContent value="family" className="space-y-4 pt-3">
              <div className="grid grid-cols-2 gap-3">
                <p className="col-span-2 text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Падар</p>
                <div className="col-span-2">
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ному насаб</Label>
                  <Input value={form.father_full_name} onChange={(e) => set("father_full_name", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Телефон (ихтиёрӣ)</Label>
                  <Input value={form.father_phone} onChange={(e) => set("father_phone", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</Label>
                  <Select value={form.father_status} onValueChange={(v) => set("father_status", v)}>
                    <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alive">Зинда</SelectItem>
                      <SelectItem value="deceased">Фавтида</SelectItem>
                      <SelectItem value="unknown">Номаълум</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Касб (ихтиёрӣ)</Label>
                  <Input value={form.father_occupation} onChange={(e) => set("father_occupation", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷои кор (ихтиёрӣ)</Label>
                  <Input value={form.father_workplace} onChange={(e) => set("father_workplace", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <p className="col-span-2 text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Модар</p>
                <div className="col-span-2">
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ному насаб</Label>
                  <Input value={form.mother_full_name} onChange={(e) => set("mother_full_name", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Телефон (ихтиёрӣ)</Label>
                  <Input value={form.mother_phone} onChange={(e) => set("mother_phone", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳолат</Label>
                  <Select value={form.mother_status} onValueChange={(v) => set("mother_status", v)}>
                    <SelectTrigger className="mt-1 h-9 rounded-lg text-[13px]"><SelectValue placeholder="Интихоб кунед" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alive">Зинда</SelectItem>
                      <SelectItem value="deceased">Фавтида</SelectItem>
                      <SelectItem value="unknown">Номаълум</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Касб (ихтиёрӣ)</Label>
                  <Input value={form.mother_occupation} onChange={(e) => set("mother_occupation", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Ҷои кор (ихтиёрӣ)</Label>
                  <Input value={form.mother_workplace} onChange={(e) => set("mother_workplace", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <p className="col-span-2 text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Оила</p>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Шумораи аъзои оила</Label>
                  <Input type="number" value={form.family_size} onChange={(e) => set("family_size", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div>
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Фарзанди чандум</Label>
                  <Input type="number" value={form.birth_order} onChange={(e) => set("birth_order", e.target.value)} className="mt-1 h-9 rounded-lg text-[13px]" />
                </div>
                <div className="col-span-2">
                  <Label className="text-[12px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Вазъи оила</Label>
                  <Input
                    value={form.family_status}
                    onChange={(e) => set("family_status", e.target.value)}
                    placeholder="Ҳанӯз тахминзада намешавад — алгоритми AI баъдтар меафзояд"
                    className="mt-1 h-9 rounded-lg text-[13px]"
                  />
                </div>
              </div>
            </TabsContent>

            {/* ── Ҳуҷҷатҳо (танҳо ҳангоми таҳрир) ── */}
            <TabsContent value="docs" className="space-y-2.5 pt-3">
              {!editingId && !editingIntakeId ? (
                <p className="text-[12.5px] py-6 text-center" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Аввал донишҷӯро сабт кунед, баъд ҳуҷҷатҳоро бор кунед.
                </p>
              ) : (
                DOCUMENT_TYPES.map((dt) => {
                  const existing = studentDocs.find((d) => d.doc_type === dt.value);
                  const meta = existing ? DOC_STATUS_META[existing.status] : null;
                  return (
                    <div key={dt.value} className="flex items-center gap-3 p-3 rounded-xl" style={{ border: "1px solid hsl(var(--border))" }}>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dt.label}</p>
                        {existing ? (
                          <p className="text-[11px] truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{existing.original_filename}</p>
                        ) : (
                          <p className="text-[11px]" style={{ color: "hsl(var(--muted-foreground))" }}>Бор карда нашудааст</p>
                        )}
                      </div>
                      {meta && (
                        <Badge className="font-semibold rounded-lg text-[10px] border-0 flex-shrink-0" style={{ background: meta.bg, color: meta.color }}>
                          <meta.icon className="h-3 w-3 mr-1" />{meta.label}
                        </Badge>
                      )}
                      {existing && meta?.label !== DOC_STATUS_META.verified.label && (
                        <>
                          <Button size="sm" variant="outline" className="h-7 px-2 rounded-lg text-[11px]" onClick={() => setDocStatus(existing, "verified")}>Тасдиқ</Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 rounded-lg text-[11px]" onClick={() => setDocStatus(existing, "rejected")}>Рад</Button>
                        </>
                      )}
                      {existing && (
                        <Button size="sm" variant="ghost" className="h-7 w-7 p-0 rounded-lg flex-shrink-0" onClick={() => deleteDocument(existing)}>
                          <Trash2 className="h-3.5 w-3.5" style={{ color: "hsl(0 72% 44%)" }} />
                        </Button>
                      )}
                      {editingId && (
                        <label className="flex-shrink-0">
                          <input
                            type="file"
                            className="hidden"
                            accept=".png,.jpg,.jpeg,.pdf,.webp"
                            disabled={uploadingDoc === dt.value}
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDocument(dt.value, f); e.target.value = ""; }}
                          />
                          <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer" style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}>
                            {uploadingDoc === dt.value ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                            {existing ? "Иваз" : "Бор кардан"}
                          </span>
                        </label>
                      )}
                      {!editingId && editingIntakeId && !existing && (
                        <span className="text-[11px] italic flex-shrink-0" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯ ҳанӯз бор накардааст</span>
                      )}
                    </div>
                  );
                })
              )}
            </TabsContent>
          </Tabs>

          <DialogFooter className="gap-2">
            <Button variant="outline" className="rounded-xl" onClick={closeDialog}>Бекор</Button>
            <Button className="rounded-xl gap-1.5" onClick={submit} disabled={creating}>
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingIntakeId ? "Тасдиқ ва сабт" : "Сабт"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Temp credentials dialog */}
      {credentials && (
        <Dialog open={!!credentials} onOpenChange={() => setCredentials(null)}>
          <DialogContent className="rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <KeyRound className="h-5 w-5" style={{ color: "hsl(var(--primary))" }} />
                Муваффақ! Маълумоти вуруд
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 pt-1">
              <p className="text-[13px] font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>Донишҷӯро ба ин маълумот огоҳ кунед:</p>
              <div className="rounded-xl p-4 space-y-2 font-mono text-[13px]" style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Email: </span><strong>{credentials.email}</strong></div>
                <div><span style={{ color: "hsl(var(--muted-foreground))" }}>Парол: </span><strong>{credentials.password}</strong></div>
              </div>
              <p className="text-[11.5px] font-semibold" style={{ color: "hsl(38 84% 38%)" }}>Паролро пас аз вуруди аввал иваз кунед.</p>
            </div>
            <DialogFooter>
              <Button className="rounded-xl" onClick={() => setCredentials(null)}>Фаҳмидам</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
