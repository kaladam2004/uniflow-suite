/**
 * Доираи ҳуқуқи қарори Super Admin — воқеан 5 намуди ҳуҷҷат (аз 7-и
 * Document Center), санҷидашуда бо RLS: order, syllabus, dorm_application,
 * book_submission, curriculum_plan. "contract" ва "announcement" қасдан
 * дар ин рӯйхат НЕСТАНД — на "тасдиқи дархост"-и воқеӣ, балки workflow-ҳои
 * дигаранд (пардохт/регистратор барои шартнома, нашр барои эълон),
 * идорашон дар саҳифаҳои алоҳидаи худ (/super-admin/contracts,
 * /super-admin/announcements) сурат мегирад.
 *
 * pendingStatuses аз enum-ҳои ВОҚЕӢ гирифта шудаанд (на ҳамеша "draft"):
 *   order_status = draft/issued/executed/archived
 *   syllabus_status = draft/submitted/approved/rejected/archived
 *   dorm_app_status = submitted/under_review/approved/rejected/waitlisted/allocated (БЕ draft)
 *   book_submission_status = submitted/under_review/approved/rejected (БЕ draft)
 *   curriculum_status = draft/approved/archived
 */
import type { DocType } from "@/pages/rector/documents/shared";

export interface DecisionConfig {
  table: string;
  pendingStatuses: string[];
  approveStatus: string;
  rejectStatus: string;
  returnStatus: string;
}

export const ADMIN_DECIDABLE: Partial<Record<DocType, DecisionConfig>> = {
  order:             { table: "student_orders",           pendingStatuses: ["draft"],                   approveStatus: "issued",   rejectStatus: "archived", returnStatus: "draft" },
  syllabus:          { table: "syllabi",                   pendingStatuses: ["draft", "submitted"],       approveStatus: "approved", rejectStatus: "rejected", returnStatus: "draft" },
  dorm_application:  { table: "dorm_applications",         pendingStatuses: ["submitted", "under_review"], approveStatus: "approved", rejectStatus: "rejected", returnStatus: "submitted" },
  book_submission:   { table: "teacher_book_submissions",  pendingStatuses: ["submitted", "under_review"], approveStatus: "approved", rejectStatus: "rejected", returnStatus: "submitted" },
  curriculum_plan:   { table: "curriculum_plans",          pendingStatuses: ["draft"],                   approveStatus: "approved", rejectStatus: "archived", returnStatus: "draft" },
};
