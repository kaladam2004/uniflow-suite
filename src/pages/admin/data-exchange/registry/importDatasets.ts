/**
 * Curated importable entities. Each `key` MUST match a `dataset_key` row in
 * public.data_import_dataset_meta (supabase/migrations/20260708000002_data_exchange_infra.sql)
 * — that table is the authoritative write-safety whitelist enforced by the
 * data_import_commit()/data_import_rollback() RPCs. This file is only the
 * matching frontend UI config (labels, template examples, mapping hints).
 *
 * Import intentionally covers a curated subset, not all ~95 tables — audit
 * logs, security events, AI conversations, computed/derived tables
 * (final_results, risk_scores) and junction tables are system-generated and
 * must never be bulk-importable.
 */
import {
  Users, Layers, BookMarked, MapPin, Star, FileText, Award, Wallet,
  Home, BookOpen, Box, UserPlus,
} from "lucide-react";
import type { ImportDatasetConfig } from "./types";
import { BLUE, SKY, INDIGO, AMBER, EMERALD, VIOLET, CYAN, TEAL } from "./domains";

export const IMPORT_DATASETS: ImportDatasetConfig[] = [
  {
    key: "students", label: "Донишҷӯён (навсозӣ)", icon: Users, color: BLUE, domain: "people",
    desc: "Навсозии маълумоти донишҷӯёни мавҷуда (сохтани нав аз ин ҷо мумкин нест)",
    uniqueHint: "Рақами донишҷӯ (student_id_number)",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "group_code", label: "Рамзи гурӯҳи нав", required: false },
      { key: "course", label: "Курс", required: false },
      { key: "status", label: "Ҳолат", required: false },
      { key: "funding_type", label: "Намуди маблағгузорӣ", required: false },
      { key: "education_level", label: "Дараҷаи таҳсил", required: false },
      { key: "study_form", label: "Шакли таҳсил", required: false },
      { key: "social_category", label: "Категорияи иҷтимоӣ", required: false },
      { key: "address", label: "Суроға", required: false },
      { key: "notes", label: "Тавзеҳ", required: false },
    ],
    example: [{ student_id_number: "STU-2024-001", group_code: "IT-21", course: "2", status: "active" }],
  },
  {
    key: "groups", label: "Гурӯҳҳо", icon: Layers, color: SKY, domain: "academic",
    desc: "Эҷод/навсозии гурӯҳҳои таҳсилӣ",
    uniqueHint: "Рамзи гурӯҳ (code)",
    cols: [
      { key: "code", label: "Рамз", required: true },
      { key: "name", label: "Ном", required: true },
      { key: "faculty_code", label: "Рамзи факулта", required: true },
      { key: "course", label: "Курс", required: true },
      { key: "enrollment_year", label: "Соли қабул", required: false },
      { key: "is_active", label: "Фаъол (true/false)", required: false },
    ],
    example: [{ code: "IT-24", name: "Информатика-24", faculty_code: "IT", course: "1", enrollment_year: "2024" }],
  },
  {
    key: "subjects", label: "Фанҳо", icon: BookMarked, color: INDIGO, domain: "curriculum",
    desc: "Эҷод/навсозии феҳристи фанҳо",
    uniqueHint: "Рамзи фан (code)",
    cols: [
      { key: "code", label: "Рамз", required: true },
      { key: "name_tg", label: "Ном (тоҷикӣ)", required: true },
      { key: "name_ru", label: "Ном (русӣ)", required: true },
      { key: "department_code", label: "Рамзи кафедра", required: false },
      { key: "description", label: "Тавзеҳ", required: false },
    ],
    example: [{ code: "MATH101", name_tg: "Математикаи олӣ", name_ru: "Высшая математика", department_code: "IT-DEP" }],
  },
  {
    key: "classrooms", label: "Аудиторияҳо", icon: MapPin, color: SKY, domain: "academic",
    desc: "Эҷод/навсозии аудиторияҳо",
    uniqueHint: "Бино + Рақам",
    cols: [
      { key: "building", label: "Бино", required: true },
      { key: "number", label: "Рақам", required: true },
      { key: "capacity", label: "Иқтидор", required: false },
      { key: "type", label: "Намуд (lecture/lab/...)", required: false },
      { key: "faculty_code", label: "Рамзи факулта", required: false },
    ],
    example: [{ building: "Бинои 1", number: "204", capacity: "40", type: "lecture" }],
  },
  {
    key: "ratings", label: "Рейтингҳо", icon: Star, color: AMBER, domain: "grading",
    desc: "Воридоти натиҷаҳои рейтинги донишҷӯён (R1/R2/R3)",
    uniqueHint: "Донишҷӯ + Фан + Семестр + Намуд",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "subject_code", label: "Рамзи фан", required: true },
      { key: "group_code", label: "Рамзи гурӯҳ", required: false },
      { key: "semester_id", label: "ID-и семестр", required: true, hint: "Аз саҳифаи Тақвими академӣ гиред" },
      { key: "kind", label: "Намуд (R1/R2/R3)", required: true },
      { key: "score", label: "Балл (0-100)", required: true },
    ],
    example: [{ student_id_number: "STU-2024-001", subject_code: "MATH101", semester_id: "00000000-0000-0000-0000-000000000000", kind: "R1", score: "85" }],
  },
  {
    key: "student_contracts", label: "Шартномаҳо (Молия)", icon: FileText, color: EMERALD, domain: "finance",
    desc: "Воридоти шартномаҳои таҳсил",
    uniqueHint: "Донишҷӯ + Соли таҳсил",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "academic_year_name", label: "Номи соли таҳсил", required: true },
      { key: "amount", label: "Маблағ", required: true },
      { key: "paid_amount", label: "Пардохтшуда", required: false },
      { key: "currency", label: "Асъор", required: false },
      { key: "status", label: "Ҳолат", required: false },
      { key: "contract_number", label: "Рақами шартнома", required: false },
    ],
    example: [{ student_id_number: "STU-2024-001", academic_year_name: "2025-2026", amount: "12000", currency: "TJS", status: "active" }],
  },
  {
    key: "scholarships", label: "Стипендияҳо", icon: Award, color: EMERALD, domain: "finance",
    desc: "Воридоти стипендияҳои таъиншуда",
    uniqueHint: "Донишҷӯ + Соли таҳсил + Намуд",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "academic_year_name", label: "Номи соли таҳсил", required: true },
      { key: "type", label: "Намуд (academic/social/...)", required: true },
      { key: "amount", label: "Маблағ", required: true },
      { key: "currency", label: "Асъор", required: false },
      { key: "status", label: "Ҳолат", required: false },
      { key: "start_date", label: "Санаи оғоз (YYYY-MM-DD)", required: false },
      { key: "end_date", label: "Санаи анҷом (YYYY-MM-DD)", required: false },
    ],
    example: [{ student_id_number: "STU-2024-001", academic_year_name: "2025-2026", type: "academic", amount: "500", currency: "TJS" }],
  },
  {
    key: "payroll_entries", label: "Музди меҳнат", icon: Wallet, color: EMERALD, domain: "finance",
    desc: "Воридоти ҳисоби музди меҳнати кормандон",
    uniqueHint: "Корманд + Сол + Моҳ",
    cols: [
      { key: "staff_email", label: "Почтаи корманд", required: true },
      { key: "period_year", label: "Сол", required: true },
      { key: "period_month", label: "Моҳ (1-12)", required: true },
      { key: "base_salary", label: "Маоши асосӣ", required: true },
      { key: "bonuses", label: "Мукофот", required: false },
      { key: "deductions", label: "Тарҳ", required: false },
      { key: "net_amount", label: "Маблағи холис", required: true },
      { key: "currency", label: "Асъор", required: false },
      { key: "status", label: "Ҳолат", required: false },
    ],
    example: [{ staff_email: "teacher@smartums.tj", period_year: "2026", period_month: "7", base_salary: "3500", net_amount: "3200", currency: "TJS" }],
  },
  {
    key: "dorm_applications", label: "Аризаҳои хобгоҳ", icon: Home, color: VIOLET, domain: "dormitory",
    desc: "Воридоти аризаҳои нав барои ҷои хобгоҳ",
    uniqueHint: "Донишҷӯ + Соли таҳсил",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "academic_year_name", label: "Номи соли таҳсил", required: true },
      { key: "desired_start_date", label: "Санаи хостшуда (YYYY-MM-DD)", required: false },
      { key: "preferred_room_type", label: "Намуди хона", required: false },
      { key: "reason", label: "Сабаб", required: false },
      { key: "phone", label: "Телефон", required: false },
      { key: "status", label: "Ҳолат", required: false },
    ],
    example: [{ student_id_number: "STU-2024-001", academic_year_name: "2025-2026", preferred_room_type: "2", phone: "+992900000001" }],
  },
  {
    key: "books", label: "Каталоги китобҳо", icon: BookOpen, color: CYAN, domain: "library",
    desc: "Воридоти оммавии китобҳо ба каталог",
    uniqueHint: "ISBN",
    cols: [
      { key: "title", label: "Унвон", required: true },
      { key: "author", label: "Муаллиф", required: false },
      { key: "isbn", label: "ISBN", required: true },
      { key: "category_name", label: "Номи категория", required: false },
      { key: "language", label: "Забон", required: false },
      { key: "publisher", label: "Ношир", required: false },
      { key: "pages", label: "Саҳифаҳо", required: false },
      { key: "publish_year", label: "Соли нашр", required: false },
    ],
    example: [{ title: "Алгебраи хаттӣ", author: "И. Раҳимов", isbn: "978-99975-0-000-1", language: "tg" }],
  },
  {
    key: "assets", label: "Дороиҳо ва инвентар", icon: Box, color: TEAL, domain: "assets",
    desc: "Воридоти оммавии дороиҳо, муҷҳизот ва инвентар",
    uniqueHint: "Рақами инвентарӣ",
    cols: [
      { key: "name", label: "Ном", required: true },
      { key: "category", label: "Категория (equipment/furniture/it/...)", required: true },
      { key: "inventory_number", label: "Рақами инвентарӣ", required: true },
      { key: "location", label: "Ҷойгиршавӣ", required: false },
      { key: "faculty_code", label: "Рамзи факулта", required: false },
      { key: "purchase_date", label: "Санаи харид (YYYY-MM-DD)", required: false },
      { key: "purchase_value", label: "Арзиш", required: false },
      { key: "condition", label: "Ҳолат (new/good/fair/...)", required: false },
      { key: "status", label: "Вазъият (in_use/in_storage/...)", required: false },
    ],
    example: [{ name: "Проектор Epson", category: "it", inventory_number: "INV-0001", location: "Бинои 1, 204", condition: "good" }],
  },
  {
    key: "applicants", label: "Довталабон", icon: UserPlus, color: BLUE, domain: "people",
    desc: "Воридоти оммавии аризадиҳандагони қабул",
    uniqueHint: "Рақами шиноснома",
    cols: [
      { key: "full_name", label: "Номи пурра", required: true },
      { key: "national_id", label: "Рақами шиноснома", required: true },
      { key: "birth_date", label: "Санаи таваллуд (YYYY-MM-DD)", required: false },
      { key: "phone", label: "Телефон", required: false },
      { key: "email", label: "Почта", required: false },
      { key: "desired_faculty_code", label: "Рамзи факултаи хостшуда", required: false },
      { key: "desired_program", label: "Ихтисоси хостшуда", required: false },
      { key: "exam_score", label: "Балли имтиҳон", required: false },
      { key: "status", label: "Ҳолат", required: false },
    ],
    example: [{ full_name: "Азимов Ахмад", national_id: "A0123456", desired_faculty_code: "IT", desired_program: "Информатика", status: "pending" }],
  },
];

export function findImportDataset(key: string): ImportDatasetConfig | undefined {
  return IMPORT_DATASETS.find(d => d.key === key);
}
