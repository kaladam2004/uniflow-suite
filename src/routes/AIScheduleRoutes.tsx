import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { Route } from "react-router-dom";

const AIScheduleOverviewPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleOverviewPage"));
const AIScheduleWeekViewPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleWeekViewPage"));
const AIScheduleDayViewPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleDayViewPage"));
const AIScheduleByGroupPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleByGroupPage"));
const AIScheduleByTeacherPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleByTeacherPage"));
const AIScheduleByRoomPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleByRoomPage"));

const ViceDeanAISchedulePage = lazy(() => import("../pages/vice-dean/ViceDeanAISchedulePage"));

const AIScheduleConflictCenterPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleConflictCenterPage"));
const AIScheduleChangeRequestsPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleChangeRequestsPage"));
const AIScheduleApprovalsPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleApprovalsPage"));
const AIScheduleHistoryPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleHistoryPage"));

const DeanGroupsPage = lazy(() => import("../pages/dean/DeanGroupsPage"));
const DeanGroupDetailPage = lazy(() => import("../pages/dean/DeanGroupDetailPage"));
const DeanTeachersPage = lazy(() => import("../pages/dean/DeanTeachersPage"));
const SubjectsPage = lazy(() => import("../pages/admin/SubjectsPage"));
const ClassroomsPage = lazy(() => import("../pages/admin/ClassroomsPage"));
const AIScheduleTeacherLoadPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleTeacherLoadPage"));

const AIScheduleExportPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleExportPage"));
const AIScheduleReportsPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleReportsPage"));
const AIScheduleSettingsPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleSettingsPage"));
const AIScheduleRulesPage = lazy(() => import("../pages/vice-dean/ai-schedule/AIScheduleRulesPage"));

/**
 * Standalone AI Schedule Management Center for Vice Dean — a self-contained
 * environment (own layout/sidebar/header, see AIScheduleLayout) mounted
 * independently of the regular /vice-dean SmartLayout shell. See App.tsx for
 * how this is wrapped.
 */
export const AIScheduleRoutes = (
  <>
    <Route path="/vice-dean/ai-schedule"                 element={<AIScheduleOverviewPage />} />
    <Route path="/vice-dean/ai-schedule/week"             element={<AIScheduleWeekViewPage />} />
    <Route path="/vice-dean/ai-schedule/day"              element={<AIScheduleDayViewPage />} />
    <Route path="/vice-dean/ai-schedule/by-group"         element={<AIScheduleByGroupPage />} />
    <Route path="/vice-dean/ai-schedule/by-teacher"       element={<AIScheduleByTeacherPage />} />
    <Route path="/vice-dean/ai-schedule/by-room"          element={<AIScheduleByRoomPage />} />

    <Route path="/vice-dean/ai-schedule/generator"        element={<ViceDeanAISchedulePage />} />
    <Route path="/vice-dean/ai-schedule/conflicts"        element={<AIScheduleConflictCenterPage />} />
    <Route path="/vice-dean/ai-schedule/change-requests"  element={<AIScheduleChangeRequestsPage />} />
    <Route path="/vice-dean/ai-schedule/approvals"        element={<AIScheduleApprovalsPage />} />
    <Route path="/vice-dean/ai-schedule/history"          element={<AIScheduleHistoryPage />} />

    <Route path="/vice-dean/ai-schedule/groups"           element={<DeanGroupsPage />} />
    <Route path="/vice-dean/ai-schedule/groups/:id"       element={<DeanGroupDetailPage />} />
    <Route path="/vice-dean/ai-schedule/teachers"         element={<DeanTeachersPage />} />
    <Route path="/vice-dean/ai-schedule/subjects"         element={<SubjectsPage />} />
    <Route path="/vice-dean/ai-schedule/classrooms"       element={<ClassroomsPage />} />
    <Route path="/vice-dean/ai-schedule/teacher-load"     element={<AIScheduleTeacherLoadPage />} />

    <Route path="/vice-dean/ai-schedule/export"           element={<AIScheduleExportPage />} />
    <Route path="/vice-dean/ai-schedule/reports"          element={<AIScheduleReportsPage />} />

    <Route path="/vice-dean/ai-schedule/settings"         element={<AIScheduleSettingsPage />} />
    <Route path="/vice-dean/ai-schedule/rules"            element={<AIScheduleRulesPage />} />
  </>
);
