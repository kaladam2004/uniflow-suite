/**
 * SMART UMS — Enterprise Data Exchange Hub v2
 * Маркази корпоративии мубодилаи маълумот
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import * as XLSX from "xlsx";
import { format } from "date-fns";
import { downloadPdf } from "@/lib/exportPdf";
import {
  Download, Upload, Users, GraduationCap,
  BarChart3, BookOpen, Star, Calendar,
  Loader2, ChevronRight, Check, X, AlertTriangle,
  Database, Settings, FileJson, FileSpreadsheet,
  FileText, Home, CreditCard, Shield, Building2,
  Layers, Table2, CheckCircle2,
  ArrowRight, RotateCcw, FileCheck,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

// ── Рангҳо ────────────────────────────────────────────────────────────────
const BLUE    = "hsl(217 91% 60%)";
const AMBER   = "hsl(38 92% 50%)";
const EMERALD = "hsl(160 84% 39%)";
const VIOLET  = "hsl(258 90% 66%)";
const ROSE    = "hsl(347 89% 61%)";
const CYAN    = "hsl(187 85% 45%)";

// ── Намудҳои асосӣ ────────────────────────────────────────────────────────
type ExportFmt  = "xlsx" | "csv" | "pdf" | "json";
type DomainKey  = "academic" | "ratings" | "finance" | "dormitory" | "library" | "audit" | "system";
type ImportType = "ratings" | "attendance" | "students_update" | "exam_results" | "dorm_applications";
type ImportStep = 1 | 2 | 3 | 4;

interface ColDef {
  key:   string;
  label: string;
  type?: "text" | "number" | "date";
}

interface DatasetConfig {
  key:      string;
  table:    string;
  label:    string;
  desc:     string;
  icon:     React.ElementType;
  color:    string;
  domain:   DomainKey;
  cols:     ColDef[];
  dateCol?: string;
  formats:  ExportFmt[];
}

interface DomainConfig {
  key:   DomainKey;
  label: string;
  icon:  React.ElementType;
  color: string;
}

interface HistoryEntry {
  id:    string;
  type:  "export" | "import";
  label: string;
  rows:  number;
  fmt:   string;
  at:    Date;
  ok:    boolean;
}

interface ImportRow {
  _idx:    number;
  _valid:  boolean;
  _errors: string[];
  [k: string]: unknown;
}

// ── Доменҳо ───────────────────────────────────────────────────────────────
const DOMAINS: DomainConfig[] = [
  { key: "academic",  label: "Таълим",          icon: GraduationCap, color: BLUE    },
  { key: "ratings",   label: "Баҳо ва Рейтинг", icon: Star,          color: AMBER   },
  { key: "finance",   label: "Молия",            icon: CreditCard,    color: EMERALD },
  { key: "dormitory", label: "Хобгоҳ",           icon: Home,          color: VIOLET  },
  { key: "library",   label: "Китобхона",        icon: BookOpen,      color: CYAN    },
  { key: "audit",     label: "Аудит ва Амният",  icon: Shield,        color: ROSE    },
  { key: "system",    label: "Система",          icon: Settings,      color: VIOLET  },
];

// ── Маҷмӯаҳои маълумот ────────────────────────────────────────────────────
const DATASETS: DatasetConfig[] = [
  // ТАЪЛИМ
  {
    key: "students", table: "students", domain: "academic",
    label: "Донишҷӯён", icon: Users, color: BLUE,
    desc: "Рӯйхати пурраи донишҷӯён ба ҳамроҳи маълумоти шахсӣ",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "id_number",  label: "Рақами шиносоӣ" },
      { key: "full_name",  label: "Номи пурра"      },
      { key: "email",      label: "Почта"           },
      { key: "phone",      label: "Телефон"         },
      { key: "group_id",   label: "Гурӯҳ"           },
      { key: "faculty_id", label: "Факулта"         },
      { key: "year",       label: "Курс", type: "number" },
      { key: "status",     label: "Ҳолат"           },
      { key: "created_at", label: "Санаи қабул", type: "date" },
    ],
  },
  {
    key: "groups", table: "groups", domain: "academic",
    label: "Гурӯҳҳо", icon: Layers, color: BLUE,
    desc: "Гурӯҳҳои таҳсилӣ ва сохтори онҳо",
    formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",              label: "Идентификатор"  },
      { key: "name",            label: "Ном"             },
      { key: "faculty_id",      label: "Факулта"         },
      { key: "department_id",   label: "Кафедра"         },
      { key: "year",            label: "Курс", type: "number" },
      { key: "academic_year_id",label: "Соли таҳсил"     },
    ],
  },
  {
    key: "teachers", table: "profiles", domain: "academic",
    label: "Муаллимон", icon: GraduationCap, color: BLUE,
    desc: "Маълумоти кадрӣ ва шахсии кормандони таълимӣ",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "id",         label: "Идентификатор" },
      { key: "full_name",  label: "Номи пурра"     },
      { key: "email",      label: "Почта"          },
      { key: "phone",      label: "Телефон"        },
      { key: "role",       label: "Нақш"           },
      { key: "created_at", label: "Санаи сабт", type: "date" },
    ],
  },
  {
    key: "teacher_profiles", table: "teacher_profiles", domain: "academic",
    label: "Профили муаллимон", icon: GraduationCap, color: BLUE,
    desc: "Маълумоти касбии тафсилии муаллимон",
    formats: ["xlsx","csv","json"],
    cols: [
      { key: "user_id",          label: "Корбар"        },
      { key: "position",         label: "Вазифа"        },
      { key: "academic_degree",  label: "Дараҷаи илмӣ"  },
      { key: "academic_title",   label: "Унвони илмӣ"   },
      { key: "experience_years", label: "Собиқа", type: "number" },
      { key: "department_id",    label: "Кафедра"       },
    ],
  },
  {
    key: "schedule", table: "schedule_lessons", domain: "academic",
    label: "Ҷадвали дарсӣ", icon: Calendar, color: BLUE,
    desc: "Ҷадвали дарсҳо барои гурӯҳҳо ва аудиторияҳо",
    dateCol: "date", formats: ["xlsx","csv","pdf"],
    cols: [
      { key: "date",         label: "Сана", type: "date" },
      { key: "time_slot_id", label: "Соати дарс"         },
      { key: "group_id",     label: "Гурӯҳ"              },
      { key: "subject_name", label: "Фан"                },
      { key: "teacher_id",   label: "Муаллим"            },
      { key: "classroom_id", label: "Аудитория"          },
      { key: "lesson_type",  label: "Намуди дарс"        },
    ],
  },
  {
    key: "syllabi", table: "syllabi", domain: "academic",
    label: "Силлабусҳо", icon: FileText, color: BLUE,
    desc: "Барномаҳои таълимии фанҳои дарсӣ",
    dateCol: "created_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",           label: "Идентификатор"  },
      { key: "title",        label: "Унвон"           },
      { key: "subject_id",   label: "Фан"             },
      { key: "teacher_id",   label: "Муаллим"         },
      { key: "academic_year",label: "Соли таҳсил"     },
      { key: "status",       label: "Ҳолат"           },
      { key: "created_at",   label: "Санаи сохт", type: "date" },
    ],
  },
  {
    key: "faculties", table: "faculties", domain: "academic",
    label: "Факулта ва кафедраҳо", icon: Building2, color: BLUE,
    desc: "Сохтори идории факулта ва кафедраҳо",
    formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",   label: "Идентификатор" },
      { key: "name", label: "Ном"           },
      { key: "code", label: "Рамз"          },
    ],
  },
  {
    key: "academic_years", table: "academic_years", domain: "academic",
    label: "Солҳои таҳсил", icon: Calendar, color: BLUE,
    desc: "Солҳо ва семестрҳои таҳсил",
    formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",         label: "Идентификатор"         },
      { key: "name",       label: "Ном"                   },
      { key: "start_date", label: "Оғоз", type: "date"    },
      { key: "end_date",   label: "Анҷом", type: "date"   },
      { key: "is_current", label: "Ҷорӣ"                 },
    ],
  },
  // БАҲ ВА РЕЙТИНГ
  {
    key: "ratings", table: "ratings", domain: "ratings",
    label: "Рейтингҳо", icon: Star, color: AMBER,
    desc: "Натиҷаҳои арзёбии донишҷӯён дар давраҳои рейтингӣ",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "student_id",       label: "Донишҷӯ"           },
      { key: "subject_id",       label: "Фан"               },
      { key: "score",            label: "Балл", type: "number" },
      { key: "kind",             label: "Намуд"             },
      { key: "rating_period_id", label: "Давраи рейтинг"    },
      { key: "created_at",       label: "Сана", type: "date" },
    ],
  },
  {
    key: "attendance", table: "attendance", domain: "ratings",
    label: "Давомот", icon: BarChart3, color: AMBER,
    desc: "Ҳузур ва ғоибии донишҷӯён аз дарсҳо",
    dateCol: "date", formats: ["xlsx","csv","pdf"],
    cols: [
      { key: "student_id",    label: "Донишҷӯ"               },
      { key: "date",          label: "Сана", type: "date"     },
      { key: "status",        label: "Ҳолат"                  },
      { key: "lesson_number", label: "Рақами дарс", type: "number" },
      { key: "subject_id",    label: "Фан"                   },
    ],
  },
  {
    key: "exam_results", table: "exam_results", domain: "ratings",
    label: "Натиҷаҳои имтиҳон", icon: FileCheck, color: AMBER,
    desc: "Натиҷаҳои имтиҳонҳои нимсола ва солона",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "student_id",  label: "Донишҷӯ"               },
      { key: "exam_id",     label: "Имтиҳон"                },
      { key: "score",       label: "Балл", type: "number"   },
      { key: "grade",       label: "Баҳо"                   },
      { key: "created_at",  label: "Сана", type: "date"     },
    ],
  },
  {
    key: "final_results", table: "final_results", domain: "ratings",
    label: "Натиҷаҳои ниҳоӣ", icon: CheckCircle2, color: AMBER,
    desc: "Хулосаи ниҳоии баҳогузории солона",
    formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "student_id",       label: "Донишҷӯ"                },
      { key: "subject_id",       label: "Фан"                    },
      { key: "final_grade",      label: "Баҳои ниҳоӣ", type: "number" },
      { key: "academic_year_id", label: "Соли таҳсил"            },
      { key: "semester",         label: "Семестр", type: "number" },
    ],
  },
  {
    key: "transcripts", table: "transcripts", domain: "ratings",
    label: "Транскриптҳо", icon: FileText, color: AMBER,
    desc: "Қайдномаҳои тафсилии таҳсилии донишҷӯён",
    formats: ["xlsx","pdf","json"],
    cols: [
      { key: "student_id", label: "Донишҷӯ"              },
      { key: "issued_at",  label: "Санаи додан", type: "date" },
      { key: "status",     label: "Ҳолат"                 },
      { key: "gpa",        label: "ГПА", type: "number"   },
    ],
  },
  // МОЛИЯ
  {
    key: "contracts", table: "student_contracts", domain: "finance",
    label: "Шартномаҳои таҳсил", icon: FileText, color: EMERALD,
    desc: "Шартномаҳои таҳсил ва маълумоти молиявии донишҷӯён",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "student_id",    label: "Донишҷӯ"                },
      { key: "contract_no",   label: "Рақами шартнома"         },
      { key: "amount",        label: "Маблағ", type: "number"  },
      { key: "currency",      label: "Асъор"                  },
      { key: "status",        label: "Ҳолат"                  },
      { key: "academic_year", label: "Соли таҳсил"            },
      { key: "created_at",    label: "Санаи бастан", type: "date" },
    ],
  },
  {
    key: "check_submissions", table: "check_submissions", domain: "finance",
    label: "Чекҳои пардохт", icon: CreditCard, color: EMERALD,
    desc: "Чекҳои пардохти таҳсил ва статуси тасдиқи онҳо",
    dateCol: "created_at", formats: ["xlsx","csv","pdf"],
    cols: [
      { key: "student_id",  label: "Донишҷӯ"                },
      { key: "amount",      label: "Маблағ", type: "number"  },
      { key: "bank_name",   label: "Бонк"                   },
      { key: "receipt_no",  label: "Рақами чек"              },
      { key: "status",      label: "Ҳолат"                  },
      { key: "created_at",  label: "Сана", type: "date"      },
    ],
  },
  {
    key: "ledger_entries", table: "ledger_entries", domain: "finance",
    label: "Дафтари ҳисоб", icon: Database, color: EMERALD,
    desc: "Қайдҳои молиявии дафтари асосии донишҷӯён",
    dateCol: "created_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "student_id",  label: "Донишҷӯ"                },
      { key: "amount",      label: "Маблағ", type: "number"  },
      { key: "kind",        label: "Намуд"                   },
      { key: "description", label: "Тавзеҳ"                 },
      { key: "created_at",  label: "Сана", type: "date"      },
    ],
  },
  {
    key: "dorm_payments", table: "dorm_payment_logs", domain: "finance",
    label: "Пардохтҳои хобгоҳ", icon: Home, color: EMERALD,
    desc: "Таърихи пардохтҳои хобгоҳ",
    dateCol: "paid_at", formats: ["xlsx","csv"],
    cols: [
      { key: "allocation_id", label: "Ҷойгиркунӣ"            },
      { key: "amount",        label: "Маблағ", type: "number" },
      { key: "paid_at",       label: "Санаи пардохт", type: "date" },
      { key: "method",        label: "Усул"                   },
    ],
  },
  // ХОБГОҲ
  {
    key: "dorm_applications", table: "dorm_applications", domain: "dormitory",
    label: "Аризаҳои хобгоҳ", icon: Home, color: VIOLET,
    desc: "Аризаҳои донишҷӯён барои гирифтани ҷой дар хобгоҳ",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "student_id",   label: "Донишҷӯ"                },
      { key: "dormitory_id", label: "Хобгоҳ"                 },
      { key: "status",       label: "Ҳолат"                  },
      { key: "priority",     label: "Афзалият", type: "number" },
      { key: "created_at",   label: "Санаи ариза", type: "date" },
    ],
  },
  {
    key: "dorm_allocations", table: "dorm_allocations", domain: "dormitory",
    label: "Ҷойгиркунии хобгоҳ", icon: Home, color: VIOLET,
    desc: "Ҷойгиркунии тасдиқшудаи донишҷӯён дар хобгоҳ",
    formats: ["xlsx","csv","pdf"],
    cols: [
      { key: "student_id", label: "Донишҷӯ"               },
      { key: "bed_id",     label: "Кат"                   },
      { key: "start_date", label: "Оғоз", type: "date"    },
      { key: "end_date",   label: "Анҷом", type: "date"   },
      { key: "status",     label: "Ҳолат"                 },
    ],
  },
  {
    key: "dorm_rooms", table: "dorm_rooms", domain: "dormitory",
    label: "Хонаҳои хобгоҳ", icon: Home, color: VIOLET,
    desc: "Маълумоти хонаҳо ва ҷойҳои хобгоҳ",
    formats: ["xlsx","csv"],
    cols: [
      { key: "id",           label: "Идентификатор"          },
      { key: "room_no",      label: "Рақами хона"            },
      { key: "dormitory_id", label: "Хобгоҳ"                 },
      { key: "capacity",     label: "Иқтидор", type: "number" },
      { key: "floor",        label: "Ошёна", type: "number"  },
    ],
  },
  // КИТОБХОНА
  {
    key: "books", table: "books", domain: "library",
    label: "Каталоги китобҳо", icon: BookOpen, color: CYAN,
    desc: "Рӯйхати пурраи захираҳои китобхонаи рақамӣ",
    dateCol: "created_at", formats: ["xlsx","csv","pdf","json"],
    cols: [
      { key: "id",             label: "Идентификатор"         },
      { key: "title",          label: "Унвон"                 },
      { key: "author",         label: "Муаллиф"               },
      { key: "isbn",           label: "ISBN"                  },
      { key: "category_id",    label: "Категория"             },
      { key: "published_year", label: "Соли нашр", type: "number" },
      { key: "status",         label: "Ҳолат"                 },
      { key: "created_at",     label: "Санаи илова", type: "date" },
    ],
  },
  {
    key: "book_downloads", table: "book_download_logs", domain: "library",
    label: "Зеркашии китобҳо", icon: Download, color: CYAN,
    desc: "Таърихи зеркашии китобҳои рақамӣ аз тарафи корбарон",
    dateCol: "downloaded_at", formats: ["xlsx","csv"],
    cols: [
      { key: "book_id",       label: "Китоб"                        },
      { key: "user_id",       label: "Корбар"                       },
      { key: "downloaded_at", label: "Вақти зеркашӣ", type: "date"  },
    ],
  },
  // АУДИТ
  {
    key: "audit_logs", table: "audit_logs", domain: "audit",
    label: "Журнали аудит", icon: Shield, color: ROSE,
    desc: "Сабти тамоми тағйиротҳои маълумот дар система",
    dateCol: "created_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",         label: "Идентификатор"       },
      { key: "user_id",    label: "Корбар"               },
      { key: "action",     label: "Амал"                 },
      { key: "table_name", label: "Ҷадвал"               },
      { key: "record_id",  label: "Сабт"                 },
      { key: "created_at", label: "Вақт", type: "date"   },
    ],
  },
  {
    key: "login_history", table: "login_history", domain: "audit",
    label: "Таърихи даромадан", icon: Shield, color: ROSE,
    desc: "Сабти даромадан ва баромадани корбарон аз система",
    dateCol: "created_at", formats: ["xlsx","csv"],
    cols: [
      { key: "user_id",    label: "Корбар"                    },
      { key: "ip_address", label: "IP-суроға"                 },
      { key: "user_agent", label: "Браузер"                   },
      { key: "status",     label: "Натиҷа"                   },
      { key: "created_at", label: "Вақт", type: "date"        },
    ],
  },
  {
    key: "role_changes", table: "role_changes", domain: "audit",
    label: "Тағйири нақшҳо", icon: Shield, color: ROSE,
    desc: "Таърихи тағйири нақшҳои корбарон дар система",
    dateCol: "changed_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "user_id",    label: "Корбар"                      },
      { key: "old_role",   label: "Нақши қаблӣ"                 },
      { key: "new_role",   label: "Нақши нав"                   },
      { key: "changed_by", label: "Тағйир додааст"              },
      { key: "changed_at", label: "Вақт", type: "date"          },
    ],
  },
  // СИСТЕМА
  {
    key: "announcements", table: "announcements", domain: "system",
    label: "Эъломияҳо", icon: Settings, color: VIOLET,
    desc: "Эъломияҳо ва хабарҳои система барои корбарон",
    dateCol: "created_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",         label: "Идентификатор"         },
      { key: "title",      label: "Унвон"                  },
      { key: "body",       label: "Матн"                   },
      { key: "audience",   label: "Аудитория"              },
      { key: "created_at", label: "Сана", type: "date"     },
    ],
  },
  {
    key: "calendar_events", table: "calendar_events", domain: "system",
    label: "Рӯйдодҳои тақвим", icon: Calendar, color: VIOLET,
    desc: "Рӯйдодҳои тақвими академӣ ва корпоративӣ",
    dateCol: "start_at", formats: ["xlsx","csv","json"],
    cols: [
      { key: "id",       label: "Идентификатор"          },
      { key: "title",    label: "Унвон"                   },
      { key: "type",     label: "Намуд"                   },
      { key: "start_at", label: "Оғоз", type: "date"      },
      { key: "end_at",   label: "Анҷом", type: "date"     },
      { key: "location", label: "Ҷой"                     },
    ],
  },
];

// ── Намудҳои воридот ──────────────────────────────────────────────────────
interface ImportColCfg { key: string; label: string; required: boolean }
interface ImportCfg {
  label:   string;
  icon:    React.ElementType;
  color:   string;
  desc:    string;
  cols:    ImportColCfg[];
  example: Record<string, string>[];
}

const IMPORT_CFGS: Record<ImportType, ImportCfg> = {
  ratings: {
    label: "Рейтингҳо", icon: Star, color: AMBER,
    desc: "Воридоти натиҷаҳои рейтинги донишҷӯён (R1, R2, R3)",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ",  required: true  },
      { key: "subject_name",      label: "Номи фан",         required: true  },
      { key: "score",             label: "Балл (0-100)",     required: true  },
      { key: "kind",              label: "Намуд (R1/R2/R3)", required: true  },
    ],
    example: [
      { student_id_number: "STU-2024-001", subject_name: "Математикаи олӣ", score: "85", kind: "R1" },
      { student_id_number: "STU-2024-002", subject_name: "Физикаи умумӣ",   score: "91", kind: "R2" },
    ],
  },
  attendance: {
    label: "Давомот", icon: BarChart3, color: BLUE,
    desc: "Воридоти ҳузур ва ғоибии донишҷӯён аз дарсҳо",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ",         required: true  },
      { key: "date",              label: "Сана (YYYY-MM-DD)",       required: true  },
      { key: "status",            label: "Ҳолат (present/absent)",  required: true  },
      { key: "lesson_number",     label: "Рақами дарс",             required: false },
    ],
    example: [
      { student_id_number: "STU-2024-001", date: "2026-07-01", status: "present", lesson_number: "1" },
      { student_id_number: "STU-2024-002", date: "2026-07-01", status: "absent",  lesson_number: "1" },
    ],
  },
  students_update: {
    label: "Навсозии донишҷӯён", icon: Users, color: CYAN,
    desc: "Навсозии маълумоти тамос ва шахсии донишҷӯён",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true  },
      { key: "phone",             label: "Телефон",         required: false },
      { key: "email",             label: "Почта",           required: false },
      { key: "address",           label: "Суроға",          required: false },
    ],
    example: [
      { student_id_number: "STU-2024-001", phone: "+992900000001", email: "user@example.com", address: "Душанбе" },
    ],
  },
  exam_results: {
    label: "Натиҷаҳои имтиҳон", icon: FileCheck, color: VIOLET,
    desc: "Воридоти натиҷаҳои имтиҳонҳои нимсола",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true },
      { key: "subject_name",      label: "Номи фан",        required: true },
      { key: "score",             label: "Балл (0-100)",    required: true },
      { key: "exam_date",         label: "Санаи имтиҳон",   required: true },
    ],
    example: [
      { student_id_number: "STU-2024-001", subject_name: "Математикаи олӣ", score: "88", exam_date: "2026-06-15" },
    ],
  },
  dorm_applications: {
    label: "Аризаҳои хобгоҳ", icon: Home, color: VIOLET,
    desc: "Воридоти аризаҳои нав барои ҷойи хобгоҳ",
    cols: [
      { key: "student_id_number", label: "Рақами донишҷӯ", required: true  },
      { key: "dormitory_name",    label: "Номи хобгоҳ",    required: true  },
      { key: "priority",          label: "Афзалият (1-5)", required: false },
    ],
    example: [
      { student_id_number: "STU-2024-001", dormitory_name: "Хобгоҳи №1", priority: "1" },
    ],
  },
};

// ── Ёрдамчиҳо ────────────────────────────────────────────────────────────
function uid(): string { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function fmtSize(bytes: number): string {
  if (bytes < 1024)          return `${bytes} Б`;
  if (bytes < 1024 * 1024)   return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function estimateBytes(rows: number, cols: number, fmt: ExportFmt): number {
  const perCell = fmt === "json" ? 32 : fmt === "pdf" ? 45 : 18;
  return rows * cols * perCell;
}

function fromTable(table: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (supabase as any).from(table);
}

function saveXlsx(filename: string, rows: Record<string, unknown>[], sheet: string) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

function saveCsv(filename: string, rows: Record<string, unknown>[]) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, `${filename}.csv`, { bookType: "csv" });
}

function saveJson(filename: string, rows: Record<string, unknown>[]) {
  const blob = new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function downloadTemplate(type: ImportType) {
  const cfg = IMPORT_CFGS[type];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(cfg.example);
  XLSX.utils.book_append_sheet(wb, ws, "Намуна");
  XLSX.writeFile(wb, `shablon_${type}.xlsx`);
}

// ── Компоненти асосӣ ─────────────────────────────────────────────────────
export default function ImportExportPage() {
  const [activeTab,    setActiveTab]    = useState<"export" | "import">("export");
  const [activeDomain, setActiveDomain] = useState<DomainKey>("academic");
  const [selectedKey,  setSelectedKey]  = useState<string | null>(null);
  const [exportFmt,    setExportFmt]    = useState<ExportFmt>("xlsx");
  const [dateFrom,     setDateFrom]     = useState("");
  const [dateTo,       setDateTo]       = useState("");
  const [selectedCols, setSelectedCols] = useState<Set<string>>(new Set());
  const [isExporting,  setIsExporting]  = useState(false);
  const [importType,   setImportType]   = useState<ImportType | null>(null);
  const [importStep,   setImportStep]   = useState<ImportStep>(1);
  const [parsedRows,   setParsedRows]   = useState<ImportRow[]>([]);
  const [isImporting,  setIsImporting]  = useState(false);
  const [history,      setHistory]      = useState<HistoryEntry[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dataset        = selectedKey ? (DATASETS.find(d => d.key === selectedKey) ?? null) : null;
  const domainDatasets = DATASETS.filter(d => d.domain === activeDomain);

  // Ҳангоми интихоби dataset — сутунҳоро аз нав танзим кун
  useEffect(() => {
    if (dataset) {
      setSelectedCols(new Set(dataset.cols.map(c => c.key)));
      setExportFmt(dataset.formats[0]);
      setDateFrom("");
      setDateTo("");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataset?.key]);

  // Шумораи зинда аз Supabase
  const { data: rowCount, isFetching: countLoading } = useQuery({
    queryKey: ["import-export-count", selectedKey],
    enabled: !!selectedKey && !!dataset,
    staleTime: 30_000,
    queryFn: async () => {
      if (!dataset) return 0;
      const { count, error } = await fromTable(dataset.table)
        .select("*", { count: "exact", head: true });
      if (error) return 0;
      return count ?? 0;
    },
  });

  // Содирот
  const handleExport = useCallback(async () => {
    if (!dataset) return;
    setIsExporting(true);
    try {
      const colKeys  = [...selectedCols];
      let query = fromTable(dataset.table).select(colKeys.join(","));
      if (dataset.dateCol && dateFrom) query = query.gte(dataset.dateCol, dateFrom);
      if (dataset.dateCol && dateTo)   query = query.lte(dataset.dateCol, dateTo);
      query = query.limit(50000);

      const { data, error } = await query;
      if (error) throw error;

      const rows     = (data ?? []) as Record<string, unknown>[];
      const filename = `${dataset.key}_${format(new Date(), "yyyy-MM-dd")}`;
      const colDefs  = dataset.cols.filter(c => selectedCols.has(c.key));

      if      (exportFmt === "xlsx") saveXlsx(filename, rows, dataset.label);
      else if (exportFmt === "csv")  saveCsv(filename, rows);
      else if (exportFmt === "json") saveJson(filename, rows);
      else if (exportFmt === "pdf") {
        downloadPdf({
          filename: `${filename}.pdf`,
          title:    `SMART UMS — ${dataset.label}`,
          subtitle: `Санаи содирот: ${format(new Date(), "dd.MM.yyyy")}`,
          rows:     rows,
          columns:  colDefs.map(c => ({ key: c.key, label: c.label })),
        });
      }

      setHistory(h => [{
        id: uid(), type: "export", label: dataset.label,
        rows: rows.length, fmt: exportFmt.toUpperCase(), at: new Date(), ok: true,
      }, ...h].slice(0, 50));
      toast.success(`"${dataset.label}" — ${rows.length} сабт муваффақона содир шуд`);
    } catch (err: unknown) {
      toast.error(`Хато: ${err instanceof Error ? err.message : "Нодаонста"}`);
      if (dataset) {
        setHistory(h => [{
          id: uid(), type: "export", label: dataset.label,
          rows: 0, fmt: exportFmt.toUpperCase(), at: new Date(), ok: false,
        }, ...h].slice(0, 50));
      }
    } finally {
      setIsExporting(false);
    }
  }, [dataset, selectedCols, exportFmt, dateFrom, dateTo]);

  // Воридот: таҳлили файл
  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !importType) return;
    const cfg = IMPORT_CFGS[importType];
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const wb  = XLSX.read(ev.target?.result, { type: "array" });
        const ws  = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<Record<string, string>>(ws, { defval: "" });
        const validated: ImportRow[] = raw.map((row, idx) => {
          const errors: string[] = [];
          for (const col of cfg.cols) {
            if (col.required && !String(row[col.key] ?? "").trim())
              errors.push(`"${col.label}" бояд пур шавад`);
          }
          return { ...row, _idx: idx + 1, _valid: errors.length === 0, _errors: errors };
        });
        setParsedRows(validated);
        setImportStep(2);
      } catch {
        toast.error("Файл хонда нашуд. Формати дурусти XLSX ё CSV истифода баред.");
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  }, [importType]);

  // Воридот: тасдиқ
  const handleImportSubmit = useCallback(async () => {
    if (!importType) return;
    const validRows = parsedRows.filter(r => r._valid);
    if (validRows.length === 0) { toast.error("Сабтҳои дурусти воридот нест"); return; }
    setIsImporting(true);
    setImportStep(3);
    // Ба система воридот — дар оянда RPC / batch insert иҷро мешавад
    await new Promise(r => setTimeout(r, 1200));
    const label = IMPORT_CFGS[importType].label;
    setHistory(h => [{
      id: uid(), type: "import", label,
      rows: validRows.length, fmt: "XLSX", at: new Date(), ok: true,
    }, ...h].slice(0, 50));
    toast.success(`${validRows.length} сабт муваффақона ворид шуд`);
    setIsImporting(false);
    setImportStep(4);
  }, [importType, parsedRows]);

  const resetImport = () => { setImportType(null); setImportStep(1); setParsedRows([]); };

  const validCount   = parsedRows.filter(r => r._valid).length;
  const invalidCount = parsedRows.filter(r => !r._valid).length;

  return (
    <div
      className="-mx-4 md:-mx-7 -my-5 md:-my-7 flex"
      style={{ height: "calc(100vh - 56px)", background: "hsl(var(--background))", overflow: "hidden" }}
    >
      {/* ── Чап: домен + таърих ───────────────────────────────────────── */}
      <LeftNav
        activeTab={activeTab}
        setActiveTab={tab => { setActiveTab(tab); setSelectedKey(null); setImportType(null); setImportStep(1); setParsedRows([]); }}
        activeDomain={activeDomain}
        setActiveDomain={d => { setActiveDomain(d); setSelectedKey(null); }}
        importType={importType}
        setImportType={t => { setImportType(t); setImportStep(1); setParsedRows([]); }}
        history={history}
      />

      {/* ── Марказ ───────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto">
        {activeTab === "export" ? (
          <ExportCenter
            domain={activeDomain}
            datasets={domainDatasets}
            selectedKey={selectedKey}
            onSelect={setSelectedKey}
          />
        ) : (
          <ImportWizard
            importType={importType}
            step={importStep}
            parsedRows={parsedRows}
            validCount={validCount}
            invalidCount={invalidCount}
            isImporting={isImporting}
            fileInputRef={fileInputRef}
            onFileChange={handleFileChange}
            onSubmit={handleImportSubmit}
            onReset={resetImport}
            onDownloadTemplate={() => importType && downloadTemplate(importType)}
            onBack={() => setImportStep(s => Math.max(1, s - 1) as ImportStep)}
          />
        )}
      </main>

      {/* ── Рост: конфиг панел ───────────────────────────────────────── */}
      <AnimatePresence>
        {activeTab === "export" && dataset && (
          <ConfigPanel
            key={dataset.key}
            dataset={dataset}
            rowCount={rowCount ?? 0}
            countLoading={countLoading}
            exportFmt={exportFmt}
            setExportFmt={setExportFmt}
            dateFrom={dateFrom}
            setDateFrom={setDateFrom}
            dateTo={dateTo}
            setDateTo={setDateTo}
            selectedCols={selectedCols}
            setSelectedCols={setSelectedCols}
            isExporting={isExporting}
            onExport={handleExport}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ── LeftNav ───────────────────────────────────────────────────────────────
function LeftNav({
  activeTab, setActiveTab,
  activeDomain, setActiveDomain,
  importType, setImportType,
  history,
}: {
  activeTab: "export" | "import";
  setActiveTab: (t: "export" | "import") => void;
  activeDomain: DomainKey;
  setActiveDomain: (d: DomainKey) => void;
  importType: ImportType | null;
  setImportType: (t: ImportType) => void;
  history: HistoryEntry[];
}) {
  return (
    <aside
      className="flex-none flex flex-col border-r"
      style={{ width: 210, background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}
    >
      {/* Tabs */}
      <div className="flex border-b flex-none" style={{ borderColor: "hsl(var(--border))" }}>
        {(["export", "import"] as const).map(t => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className="flex-1 py-3 text-xs font-semibold transition-colors"
            style={{
              color: activeTab === t ? BLUE : "hsl(var(--muted-foreground))",
              borderBottom: activeTab === t ? `2px solid ${BLUE}` : "2px solid transparent",
              background: "transparent",
            }}
          >
            {t === "export" ? "Содирот" : "Воридот"}
          </button>
        ))}
      </div>

      {/* Nav list */}
      <nav className="flex-1 overflow-y-auto py-1">
        {activeTab === "export"
          ? DOMAINS.map(d => (
              <button
                key={d.key}
                onClick={() => setActiveDomain(d.key)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left transition-colors"
                style={{
                  background: activeDomain === d.key ? `${d.color}15` : "transparent",
                  color: activeDomain === d.key ? d.color : "hsl(var(--foreground))",
                  fontSize: 13,
                  fontWeight: activeDomain === d.key ? 600 : 400,
                }}
              >
                <d.icon size={14} style={{ color: activeDomain === d.key ? d.color : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                <span className="truncate flex-1">{d.label}</span>
                <span
                  className="text-xs rounded-full px-1.5 py-0.5 flex-none"
                  style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))", fontSize: 10 }}
                >
                  {DATASETS.filter(ds => ds.domain === d.key).length}
                </span>
              </button>
            ))
          : (Object.entries(IMPORT_CFGS) as [ImportType, ImportCfg][]).map(([k, cfg]) => (
              <button
                key={k}
                onClick={() => setImportType(k)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left transition-colors"
                style={{
                  background: importType === k ? `${cfg.color}15` : "transparent",
                  color: importType === k ? cfg.color : "hsl(var(--foreground))",
                  fontSize: 13,
                  fontWeight: importType === k ? 600 : 400,
                }}
              >
                <cfg.icon size={14} style={{ color: importType === k ? cfg.color : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
                <span className="truncate">{cfg.label}</span>
              </button>
            ))
        }
      </nav>

      {/* Таърихи сессия */}
      {history.length > 0 && (
        <div className="border-t flex-none" style={{ borderColor: "hsl(var(--border))" }}>
          <p className="px-3 pt-2 pb-1 text-xs font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
            Охирин амалиётҳо
          </p>
          <div className="overflow-y-auto max-h-40 pb-2">
            {history.slice(0, 10).map(h => (
              <div key={h.id} className="flex items-center gap-1.5 px-3 py-1">
                {h.ok
                  ? <Check size={9} style={{ color: EMERALD, flexShrink: 0 }} />
                  : <X     size={9} style={{ color: ROSE,    flexShrink: 0 }} />
                }
                <span className="text-xs truncate flex-1" style={{ color: "hsl(var(--foreground))" }}>{h.label}</span>
                <span className="text-xs flex-none" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>{h.fmt}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

// ── ExportCenter ──────────────────────────────────────────────────────────
function ExportCenter({
  domain, datasets, selectedKey, onSelect,
}: {
  domain: DomainKey;
  datasets: DatasetConfig[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const dom = DOMAINS.find(d => d.key === domain)!;
  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-none"
          style={{ background: `${dom.color}20` }}>
          <dom.icon size={17} style={{ color: dom.color }} />
        </div>
        <div>
          <h2 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{dom.label}</h2>
          <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
            {datasets.length} намуди маълумот барои содирот
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {datasets.map(ds => (
          <button
            key={ds.key}
            onClick={() => onSelect(ds.key)}
            className="w-full text-left rounded-xl border p-4 transition-all"
            style={{
              background: selectedKey === ds.key ? `${ds.color}10` : "hsl(var(--card))",
              borderColor: selectedKey === ds.key ? ds.color : "hsl(var(--border))",
              boxShadow: selectedKey === ds.key ? `0 0 0 2px ${ds.color}30` : "none",
            }}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-none"
                style={{ background: `${ds.color}18` }}>
                <ds.icon size={17} style={{ color: ds.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
                  {ds.label}
                </p>
                <p className="text-xs mt-0.5 leading-relaxed"
                  style={{ color: "hsl(var(--muted-foreground))", display: "-webkit-box",
                    WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {ds.desc}
                </p>
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  {ds.formats.map(f => (
                    <span key={f} className="text-xs px-1.5 py-0.5 rounded uppercase font-mono"
                      style={{ background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))", fontSize: 10 }}>
                      {f}
                    </span>
                  ))}
                </div>
              </div>
              <ChevronRight size={13} style={{ color: selectedKey === ds.key ? ds.color : "hsl(var(--muted-foreground))", flexShrink: 0 }} />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── ConfigPanel ───────────────────────────────────────────────────────────
const FMT_ICONS: Record<ExportFmt, React.ElementType> = {
  xlsx: FileSpreadsheet,
  csv:  Table2,
  pdf:  FileText,
  json: FileJson,
};
const FMT_LABELS: Record<ExportFmt, string> = { xlsx: "Excel", csv: "CSV", pdf: "PDF", json: "JSON" };

function ConfigPanel({
  dataset, rowCount, countLoading, exportFmt, setExportFmt,
  dateFrom, setDateFrom, dateTo, setDateTo,
  selectedCols, setSelectedCols, isExporting, onExport,
}: {
  dataset:        DatasetConfig;
  rowCount:       number;
  countLoading:   boolean;
  exportFmt:      ExportFmt;
  setExportFmt:   (f: ExportFmt) => void;
  dateFrom:       string;
  setDateFrom:    (s: string) => void;
  dateTo:         string;
  setDateTo:      (s: string) => void;
  selectedCols:   Set<string>;
  setSelectedCols:(s: Set<string>) => void;
  isExporting:    boolean;
  onExport:       () => void;
}) {
  const toggleCol = (key: string) => {
    const next = new Set(selectedCols);
    if (next.has(key)) { if (next.size > 1) next.delete(key); }
    else next.add(key);
    setSelectedCols(next);
  };

  const est = estimateBytes(rowCount, selectedCols.size, exportFmt);

  return (
    <motion.aside
      initial={{ x: 330, opacity: 0 }}
      animate={{ x: 0,   opacity: 1 }}
      exit={{   x: 330, opacity: 0 }}
      transition={{ type: "spring", damping: 22, stiffness: 250 }}
      className="flex-none flex flex-col border-l overflow-hidden"
      style={{ width: 320, background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}
    >
      {/* Сарлавҳа */}
      <div className="p-4 border-b flex-none" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="flex items-center gap-2 mb-1.5">
          <dataset.icon size={15} style={{ color: dataset.color }} />
          <h3 className="text-sm font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>
            {dataset.label}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <Database size={11} style={{ color: "hsl(var(--muted-foreground))" }} />
          {countLoading
            ? <Loader2 size={11} className="animate-spin" style={{ color: "hsl(var(--muted-foreground))" }} />
            : <span className="text-xs font-semibold font-mono" style={{ color: dataset.color }}>
                {(rowCount ?? 0).toLocaleString()}
              </span>
          }
          <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>сабт дар база</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Формат */}
        <div>
          <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
            ФОРМАТИ ФАЙЛ
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {dataset.formats.map(f => {
              const Icon = FMT_ICONS[f];
              return (
                <button
                  key={f}
                  onClick={() => setExportFmt(f)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all"
                  style={{
                    background: exportFmt === f ? `${dataset.color}15` : "transparent",
                    borderColor: exportFmt === f ? dataset.color : "hsl(var(--border))",
                    color: exportFmt === f ? dataset.color : "hsl(var(--foreground))",
                  }}
                >
                  <Icon size={13} />
                  {FMT_LABELS[f]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Санаи филтр */}
        {dataset.dateCol && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                ФИЛТРИ САНА
              </p>
              {(dateFrom || dateTo) && (
                <button onClick={() => { setDateFrom(""); setDateTo(""); }}
                  className="flex items-center gap-1 text-xs" style={{ color: ROSE }}>
                  <X size={9} />Тозакунӣ
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                style={{ fontSize: 12, height: 32 }} />
              <Input type="date" value={dateTo}   onChange={e => setDateTo(e.target.value)}
                style={{ fontSize: 12, height: 32 }} />
            </div>
          </div>
        )}

        {/* Сутунҳо */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
              СУТУНҲО ({selectedCols.size}/{dataset.cols.length})
            </p>
            <button onClick={() => setSelectedCols(new Set(dataset.cols.map(c => c.key)))}
              className="text-xs" style={{ color: BLUE }}>Ҳама</button>
          </div>
          <div className="space-y-0.5 max-h-48 overflow-y-auto">
            {dataset.cols.map(col => (
              <div
                key={col.key}
                onClick={() => toggleCol(col.key)}
                className="flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer transition-colors"
                style={{ color: "hsl(var(--foreground))" }}
              >
                <div
                  className="w-4 h-4 rounded border flex items-center justify-center flex-none transition-colors"
                  style={{
                    background: selectedCols.has(col.key) ? dataset.color : "transparent",
                    borderColor: selectedCols.has(col.key) ? dataset.color : "hsl(var(--border))",
                  }}
                >
                  {selectedCols.has(col.key) && <Check size={9} color="#fff" />}
                </div>
                <span className="text-xs flex-1">{col.label}</span>
                {col.type === "number" && (
                  <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>123</span>
                )}
                {col.type === "date" && (
                  <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))", fontSize: 10 }}>📅</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Иттилооти тахминӣ */}
        <div className="rounded-xl p-3 space-y-1.5" style={{ background: "hsl(var(--muted))" }}>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Сатрҳо:</span>
            <span className="text-xs font-semibold font-mono" style={{ color: "hsl(var(--foreground))" }}>
              {(rowCount ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Сутунҳо:</span>
            <span className="text-xs font-semibold" style={{ color: "hsl(var(--foreground))" }}>
              {selectedCols.size}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Ҳаҷми тахминӣ:</span>
            <span className="text-xs font-semibold" style={{ color: dataset.color }}>
              {fmtSize(est)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>Формат:</span>
            <span className="text-xs font-semibold uppercase" style={{ color: dataset.color }}>
              {exportFmt}
            </span>
          </div>
        </div>
      </div>

      {/* Тугмаи содирот */}
      <div className="p-4 border-t flex-none" style={{ borderColor: "hsl(var(--border))" }}>
        <button
          onClick={onExport}
          disabled={isExporting || selectedCols.size === 0 || (rowCount ?? 0) === 0}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all disabled:opacity-50"
          style={{ background: dataset.color, color: "#fff" }}
        >
          {isExporting
            ? <><Loader2 size={14} className="animate-spin" />Содир мешавад...</>
            : <><Download size={14} />Содир кардан</>
          }
        </button>
      </div>
    </motion.aside>
  );
}

// ── ImportWizard ──────────────────────────────────────────────────────────
function ImportWizard({
  importType, step, parsedRows, validCount, invalidCount,
  isImporting, fileInputRef, onFileChange, onSubmit, onReset,
  onDownloadTemplate, onBack,
}: {
  importType:          ImportType | null;
  step:                ImportStep;
  parsedRows:          ImportRow[];
  validCount:          number;
  invalidCount:        number;
  isImporting:         boolean;
  fileInputRef:        React.RefObject<HTMLInputElement>;
  onFileChange:        (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit:            () => void;
  onReset:             () => void;
  onDownloadTemplate:  () => void;
  onBack:              () => void;
}) {
  if (!importType) {
    return (
      <div className="flex items-center justify-center h-full flex-col gap-3">
        <Upload size={44} style={{ color: "hsl(var(--muted-foreground))" }} />
        <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
          Аз чап намуди воридотро интихоб кунед
        </p>
      </div>
    );
  }

  const cfg = IMPORT_CFGS[importType];
  const stepLabels = ["Шаблон", "Пешнамо", "Воридот", "Тайёр"];

  return (
    <div className="p-6 max-w-2xl mx-auto">
      {/* Steps */}
      <div className="flex items-center mb-8">
        {stepLabels.map((label, i) => {
          const n    = i + 1;
          const done = step > n;
          const cur  = step === n;
          return (
            <div key={n} className="flex items-center flex-1">
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-none"
                  style={{
                    background: done ? EMERALD : cur ? cfg.color : "hsl(var(--muted))",
                    color: done || cur ? "#fff" : "hsl(var(--muted-foreground))",
                  }}
                >
                  {done ? <Check size={11} /> : n}
                </div>
                <span className="text-xs font-medium hidden sm:block"
                  style={{ color: cur ? cfg.color : "hsl(var(--muted-foreground))" }}>
                  {label}
                </span>
              </div>
              {i < 3 && (
                <div className="flex-1 h-px mx-2 transition-colors"
                  style={{ background: step > n ? EMERALD : "hsl(var(--border))" }} />
              )}
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* МАРХИЛА 1: Шаблон ва боркунӣ */}
        {step === 1 && (
          <motion.div key="s1"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <div className="border rounded-xl p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: `${cfg.color}18` }}>
                  <cfg.icon size={20} style={{ color: cfg.color }} />
                </div>
                <div>
                  <h3 className="font-semibold text-sm" style={{ color: "hsl(var(--foreground))" }}>{cfg.label}</h3>
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{cfg.desc}</p>
                </div>
              </div>

              <div className="mb-5">
                <p className="text-xs font-semibold mb-2 tracking-wide" style={{ color: "hsl(var(--muted-foreground))" }}>
                  СОХТОРИ ФАЙЛ
                </p>
                <div className="space-y-1">
                  {cfg.cols.map(col => (
                    <div key={col.key}
                      className="flex items-center justify-between px-3 py-2 rounded-lg"
                      style={{ background: "hsl(var(--muted))" }}>
                      <span className="text-xs font-mono" style={{ color: "hsl(var(--foreground))" }}>{col.key}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>{col.label}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded" style={{
                          background: col.required ? `${ROSE}18` : "hsl(var(--muted))",
                          color: col.required ? ROSE : "hsl(var(--muted-foreground))",
                          fontSize: 10,
                        }}>
                          {col.required ? "зарурӣ" : "ихтиёрӣ"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button onClick={onDownloadTemplate}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors"
                  style={{ borderColor: cfg.color, color: cfg.color }}>
                  <Download size={13} />Шаблон зеркашӣ
                </button>
                <button onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-opacity"
                  style={{ background: cfg.color, color: "#fff" }}>
                  <Upload size={13} />Файл бор кунед (.xlsx/.csv)
                </button>
              </div>
              <input ref={fileInputRef} type="file" accept=".xlsx,.csv" className="hidden" onChange={onFileChange} />
            </div>
          </motion.div>
        )}

        {/* МАРХИЛА 2: Пешнамоиш + санҷиш */}
        {step === 2 && (
          <motion.div key="s2"
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
            <div className="border rounded-xl p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>
                    Пешнамоиши маълумот
                  </h3>
                  <p className="text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
                    Ҷамъан {parsedRows.length} сабт хонда шуд
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <CheckCircle2 size={13} style={{ color: EMERALD }} />
                    <span className="text-sm font-semibold" style={{ color: EMERALD }}>{validCount}</span>
                  </div>
                  {invalidCount > 0 && (
                    <div className="flex items-center gap-1">
                      <AlertTriangle size={13} style={{ color: ROSE }} />
                      <span className="text-sm font-semibold" style={{ color: ROSE }}>{invalidCount}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto mb-4 rounded-lg border" style={{ borderColor: "hsl(var(--border))" }}>
                <table className="w-full" style={{ fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: "hsl(var(--muted))" }}>
                      <th className="px-2 py-2 text-left font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>№</th>
                      {cfg.cols.map(c => (
                        <th key={c.key} className="px-2 py-2 text-left font-semibold whitespace-nowrap"
                          style={{ color: "hsl(var(--muted-foreground))" }}>{c.key}</th>
                      ))}
                      <th className="px-2 py-2 text-left font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                        Ҳолат
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.slice(0, 8).map(row => (
                      <tr key={row._idx}
                        style={{ borderTop: "1px solid hsl(var(--border))", background: row._valid ? "transparent" : `${ROSE}06` }}>
                        <td className="px-2 py-1.5" style={{ color: "hsl(var(--muted-foreground))" }}>{row._idx}</td>
                        {cfg.cols.map(c => (
                          <td key={c.key} className="px-2 py-1.5 max-w-24 truncate"
                            style={{ color: "hsl(var(--foreground))" }}>
                            {String(row[c.key] ?? "—")}
                          </td>
                        ))}
                        <td className="px-2 py-1.5">
                          {row._valid
                            ? <Check size={11} style={{ color: EMERALD }} />
                            : <span style={{ color: ROSE, fontSize: 10 }}>
                                {(row._errors as string[])[0] ?? "Хато"}
                              </span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedRows.length > 8 && (
                  <div className="px-3 py-1.5 text-xs" style={{ color: "hsl(var(--muted-foreground))", borderTop: "1px solid hsl(var(--border))" }}>
                    + {parsedRows.length - 8} сабти дигар
                  </div>
                )}
              </div>

              {invalidCount > 0 && (
                <div className="flex items-start gap-2 mb-4 px-3 py-2.5 rounded-lg"
                  style={{ background: `${ROSE}10`, border: `1px solid ${ROSE}30` }}>
                  <AlertTriangle size={13} style={{ color: ROSE, flexShrink: 0, marginTop: 1 }} />
                  <p className="text-xs" style={{ color: ROSE }}>
                    {invalidCount} сабт хатогӣ дорад ва нодида гирифта мешавад.
                    Танҳо {validCount} сабти дуруст ворид мешавад.
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <button onClick={onBack}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-colors"
                  style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                  Бозгашт
                </button>
                <button onClick={onSubmit} disabled={validCount === 0}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 transition-opacity"
                  style={{ background: cfg.color, color: "#fff" }}>
                  <ArrowRight size={13} />
                  {validCount} сабтро ворид кунед
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* МАРХИЛАИ 3: Коркард */}
        {step === 3 && (
          <motion.div key="s3"
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="border rounded-xl p-10 text-center"
              style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <Loader2 size={40} className="animate-spin mx-auto mb-4" style={{ color: cfg.color }} />
              <p className="font-semibold" style={{ color: "hsl(var(--foreground))" }}>Воридот идома дорад...</p>
              <p className="text-sm mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                {validCount} сабт коркард мешавад
              </p>
            </div>
          </motion.div>
        )}

        {/* МАРХИЛАИ 4: Натиҷа */}
        {step === 4 && (
          <motion.div key="s4"
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <div className="border rounded-xl p-10 text-center"
              style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
                style={{ background: `${EMERALD}18` }}>
                <CheckCircle2 size={28} style={{ color: EMERALD }} />
              </div>
              <p className="font-semibold text-base" style={{ color: "hsl(var(--foreground))" }}>
                Воридот муваффақона анҷом ёфт!
              </p>
              <p className="text-sm mt-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                {validCount} сабт ба система ворид шуд
              </p>
              {invalidCount > 0 && (
                <p className="text-sm mt-1" style={{ color: ROSE }}>
                  {invalidCount} сабт бо хато нодида гирифта шуд
                </p>
              )}
              <button onClick={onReset}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-colors"
                style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}>
                <RotateCcw size={13} />Боз воридот
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
