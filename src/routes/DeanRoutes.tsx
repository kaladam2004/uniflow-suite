import { lazy } from "react";
import { Route } from "react-router-dom";

// Dean
const DeanDashboardPage = lazy(() => import("../pages/dean/DeanDashboardPage"));
const DeanDepartmentsPage = lazy(() => import("../pages/dean/DeanDepartmentsPage"));
const DeanGroupsPage = lazy(() => import("../pages/dean/DeanGroupsPage"));
const DeanStudentsPage = lazy(() => import("../pages/dean/DeanStudentsPage"));
const DeanTeachersPage = lazy(() => import("../pages/dean/DeanTeachersPage"));
const DeanSchedulePage = lazy(() => import("../pages/dean/DeanSchedulePage"));
const DeanCurriculumPage = lazy(() => import("../pages/dean/DeanCurriculumPage"));
const DeanPerformancePage = lazy(() => import("../pages/dean/DeanPerformancePage"));
const DeanExamsPage = lazy(() => import("../pages/dean/DeanExamsPage"));
const DeanApprovalsPage = lazy(() => import("../pages/dean/DeanApprovalsPage"));
const DeanContractsPage = lazy(() => import("../pages/dean/DeanContractsPage"));
const DeanBlockedPage = lazy(() => import("../pages/dean/DeanBlockedPage"));
const DeanAnnouncementsPage = lazy(() => import("../pages/dean/DeanAnnouncementsPage"));
const DeanReportsPage = lazy(() => import("../pages/dean/DeanReportsPage"));
const DeanOrdersPage = lazy(() => import("../pages/dean/DeanOrdersPage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const AcademicCalendarPage = lazy(() => import("../pages/admin/AcademicCalendarPage"));
const TeacherProfilePage = lazy(() => import("../pages/TeacherProfilePage"));
const StudentProfilePage = lazy(() => import("../pages/StudentProfilePage"));


// Vice Dean
const ViceDeanDashboardPage = lazy(() => import("../pages/vice-dean/ViceDeanDashboardPage"));
const ViceDeanSchedulePage = lazy(() => import("../pages/vice-dean/ViceDeanSchedulePage"));
const ViceDeanAISchedulePage = lazy(() => import("../pages/vice-dean/ViceDeanAISchedulePage"));
const ViceDeanApprovalsPage = lazy(() => import("../pages/vice-dean/ViceDeanApprovalsPage"));
const ViceDeanContractsPage = lazy(() => import("../pages/vice-dean/ViceDeanContractsPage"));
const ViceDeanAttendancePage = lazy(() => import("../pages/vice-dean/ViceDeanAttendancePage"));
const ViceDeanGroupsPage = lazy(() => import("../pages/vice-dean/ViceDeanGroupsPage"));
const ViceDeanStudentsPage = lazy(() => import("../pages/vice-dean/ViceDeanStudentsPage"));
const ViceDeanAtRiskPage = lazy(() => import("../pages/vice-dean/ViceDeanAtRiskPage"));
const ViceDeanPerformancePage = lazy(() => import("../pages/vice-dean/ViceDeanPerformancePage"));
const ViceDeanCurriculumPage = lazy(() => import("../pages/vice-dean/ViceDeanCurriculumPage"));
const ViceDeanAnnouncementsPage = lazy(() => import("../pages/vice-dean/ViceDeanAnnouncementsPage"));
const ViceDeanReportsPage = lazy(() => import("../pages/vice-dean/ViceDeanReportsPage"));
const ViceDeanApprovalHistoryPage = lazy(() => import("../pages/vice-dean/ViceDeanApprovalHistoryPage"));

export const DeanRoutes = (
  <>
    <Route path="/dean"                   element={<DeanDashboardPage />} />
    <Route path="/dean/departments"       element={<DeanDepartmentsPage />} />
    <Route path="/dean/groups"            element={<DeanGroupsPage />} />
    <Route path="/dean/students"          element={<DeanStudentsPage />} />
    <Route path="/dean/teachers"          element={<DeanTeachersPage />} />
    <Route path="/dean/schedule"          element={<DeanSchedulePage />} />
    <Route path="/dean/curriculum"        element={<DeanCurriculumPage />} />
    <Route path="/dean/performance"       element={<DeanPerformancePage />} />
    <Route path="/dean/exams"             element={<DeanExamsPage />} />
    <Route path="/dean/approvals"         element={<DeanApprovalsPage />} />
    <Route path="/dean/contracts"         element={<DeanContractsPage />} />
    <Route path="/dean/blocked"           element={<DeanBlockedPage />} />
    <Route path="/dean/announcements"     element={<DeanAnnouncementsPage />} />
    <Route path="/dean/reports"           element={<DeanReportsPage />} />
    <Route path="/dean/orders"            element={<DeanOrdersPage />} />
    <Route path="/dean/calendar"          element={<AcademicCalendarPage />} />
    <Route path="/dean/profile"           element={<ProfilePage />} />
    <Route path="/dean/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/dean/students/:studentId" element={<StudentProfilePage />} />

    <Route path="/vice-dean"                    element={<ViceDeanDashboardPage />} />
    <Route path="/vice-dean/schedule"           element={<ViceDeanSchedulePage />} />
    <Route path="/vice-dean/ai-schedule"        element={<ViceDeanAISchedulePage />} />
    <Route path="/vice-dean/approvals"          element={<ViceDeanApprovalsPage />} />
    <Route path="/vice-dean/contracts"          element={<ViceDeanContractsPage />} />
    <Route path="/vice-dean/attendance"         element={<ViceDeanAttendancePage />} />
    <Route path="/vice-dean/groups"             element={<ViceDeanGroupsPage />} />
    <Route path="/vice-dean/students"           element={<ViceDeanStudentsPage />} />
    <Route path="/vice-dean/at-risk"            element={<ViceDeanAtRiskPage />} />
    <Route path="/vice-dean/blocked"            element={<DeanBlockedPage />} />
    <Route path="/vice-dean/performance"        element={<ViceDeanPerformancePage />} />
    <Route path="/vice-dean/curriculum"         element={<ViceDeanCurriculumPage />} />
    <Route path="/vice-dean/exams"              element={<DeanExamsPage />} />
    <Route path="/vice-dean/announcements"      element={<ViceDeanAnnouncementsPage />} />
    <Route path="/vice-dean/reports"            element={<ViceDeanReportsPage />} />
    <Route path="/vice-dean/approval-history"   element={<ViceDeanApprovalHistoryPage />} />
    <Route path="/vice-dean/calendar"           element={<AcademicCalendarPage />} />
    <Route path="/vice-dean/profile"            element={<ProfilePage />} />
    <Route path="/vice-dean/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/vice-dean/students/:studentId" element={<StudentProfilePage />} />
  </>
);
