import { lazy } from "react";
import { Route } from "react-router-dom";

// Vice Dean Static Imports (For maximum reliability)
import ViceDeanGroupsPage from "../pages/vice-dean/ViceDeanGroupsPage";
import ViceDeanPerformancePage from "../pages/vice-dean/ViceDeanPerformancePage";
import ViceDeanContractsPage from "../pages/vice-dean/ViceDeanContractsPage";
import ViceDeanReportsPage from "../pages/vice-dean/ViceDeanReportsPage";
import DeanContractsPage from "../pages/dean/DeanContractsPage";

// Dean Lazy
const DeanDashboardPage = lazy(() => import("../pages/dean/DeanDashboardPage"));
const DeanDepartmentsPage = lazy(() => import("../pages/dean/DeanDepartmentsPage"));
const DeanDepartmentDetailPage = lazy(() => import("../pages/dean/DeanDepartmentDetailPage"));
const DeanGroupsPage = lazy(() => import("../pages/dean/DeanGroupsPage"));
const DeanGroupDetailPage = lazy(() => import("../pages/dean/DeanGroupDetailPage"));
const DeanStudentsPage = lazy(() => import("../pages/dean/DeanStudentsPage"));
const DeanTeachersPage = lazy(() => import("../pages/dean/DeanTeachersPage"));
const DeanSchedulePage = lazy(() => import("../pages/dean/DeanSchedulePage"));
const DeanCurriculumPage = lazy(() => import("../pages/dean/DeanCurriculumPage"));
const DeanPerformancePage = lazy(() => import("../pages/dean/DeanPerformancePage"));
const DeanExamsPage = lazy(() => import("../pages/dean/DeanExamsPage"));
const DeanBlockedPage = lazy(() => import("../pages/dean/DeanBlockedPage"));
const DeanAnnouncementsPage = lazy(() => import("../pages/dean/DeanAnnouncementsPage"));
const DeanReportsPage = lazy(() => import("../pages/dean/DeanReportsPage"));
const DeanOrdersPage = lazy(() => import("../pages/dean/DeanOrdersPage"));
const DeanOrderViewerPage = lazy(() => import("../pages/dean/DeanOrderViewerPage"));
const DeanContractDetailPage = lazy(() => import("../pages/dean/DeanContractDetailPage"));
const DeanCuratorsPage = lazy(() => import("../pages/dean/DeanCuratorsPage"));
const DeanAttendancePage = lazy(() => import("../pages/dean/DeanAttendancePage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage"));
const AcademicCalendarPage = lazy(() => import("../pages/admin/AcademicCalendarPage"));
const RatingPeriodsPage = lazy(() => import("../pages/RatingPeriodsPage"));
const AIAssistantPage = lazy(() => import("../pages/_shared/AIAssistantPage"));
const TeacherProfilePage = lazy(() => import("../pages/TeacherProfilePage"));
const StudentProfilePage = lazy(() => import("../pages/StudentProfilePage"));

// Vice Dean Lazy
const ViceDeanDashboardPage = lazy(() => import("../pages/vice-dean/ViceDeanDashboardPage"));
const ViceDeanSchedulePage = lazy(() => import("../pages/vice-dean/ViceDeanSchedulePage"));
const ViceDeanAISchedulePage = lazy(() => import("../pages/vice-dean/ViceDeanAISchedulePage"));
const ViceDeanAttendancePage = lazy(() => import("../pages/vice-dean/ViceDeanAttendancePage"));
const ViceDeanStudentsPage = lazy(() => import("../pages/vice-dean/ViceDeanStudentsPage"));
const ViceDeanCurriculumPage = lazy(() => import("../pages/vice-dean/ViceDeanCurriculumPage"));
const ViceDeanAnnouncementsPage = lazy(() => import("../pages/vice-dean/ViceDeanAnnouncementsPage"));
const ViceDeanTeachersPage = lazy(() => import("../pages/vice-dean/ViceDeanTeachersPage"));

export const DeanRoutes = (
  <>
    <Route path="/dean"                   element={<DeanDashboardPage />} />
    <Route path="/dean/departments"       element={<DeanDepartmentsPage />} />
    <Route path="/dean/departments/:id"   element={<DeanDepartmentDetailPage />} />
    <Route path="/dean/groups"            element={<DeanGroupsPage />} />
    <Route path="/dean/groups/:id"        element={<DeanGroupDetailPage />} />
    <Route path="/dean/students"          element={<DeanStudentsPage />} />
    <Route path="/dean/teachers"          element={<DeanTeachersPage />} />
    <Route path="/dean/curators"          element={<DeanCuratorsPage />} />
    <Route path="/dean/attendance"        element={<DeanAttendancePage />} />
    <Route path="/dean/schedule"          element={<DeanSchedulePage />} />
    <Route path="/dean/curriculum"        element={<DeanCurriculumPage />} />
    <Route path="/dean/performance"       element={<DeanPerformancePage />} />
    <Route path="/dean/exams"             element={<DeanExamsPage />} />
    <Route path="/dean/contracts"         element={<DeanContractsPage />} />
    <Route path="/dean/contracts/:id"     element={<DeanContractDetailPage />} />
    <Route path="/dean/blocked"           element={<DeanBlockedPage />} />
    <Route path="/dean/announcements"     element={<DeanAnnouncementsPage />} />
    <Route path="/dean/reports"           element={<DeanReportsPage />} />
    <Route path="/dean/orders"            element={<DeanOrdersPage />} />
    <Route path="/dean/orders/:orderId"   element={<DeanOrderViewerPage />} />
    <Route path="/dean/ai-assistant"      element={<AIAssistantPage />} />
    <Route path="/dean/calendar"          element={<AcademicCalendarPage />} />
    <Route path="/dean/rating-periods"    element={<RatingPeriodsPage />} />
    <Route path="/dean/profile"           element={<ProfilePage />} />
    <Route path="/dean/notifications"     element={<NotificationsPage />} />
    <Route path="/dean/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/dean/students/:studentId" element={<StudentProfilePage />} />
  </>
);

export const ViceDeanRoutes = (
  <>
    <Route path="/vice-dean"                    element={<ViceDeanDashboardPage />} />
    <Route path="/vice-dean/schedule"           element={<ViceDeanSchedulePage />} />
    <Route path="/vice-dean/ai-schedule"        element={<ViceDeanAISchedulePage />} />
    <Route path="/vice-dean/contracts"          element={<ViceDeanContractsPage />} />
    <Route path="/vice-dean/attendance"         element={<ViceDeanAttendancePage />} />
    <Route path="/vice-dean/groups"             element={<ViceDeanGroupsPage />} />
    <Route path="/vice-dean/groups/:id"         element={<DeanGroupDetailPage />} />
    <Route path="/vice-dean/students"           element={<ViceDeanStudentsPage />} />
    <Route path="/vice-dean/blocked"            element={<DeanBlockedPage />} />
    <Route path="/vice-dean/performance"        element={<ViceDeanPerformancePage />} />
    <Route path="/vice-dean/curriculum"         element={<ViceDeanCurriculumPage />} />
    <Route path="/vice-dean/departments"        element={<DeanDepartmentsPage />} />
    <Route path="/vice-dean/departments/:id"    element={<DeanDepartmentDetailPage />} />
    <Route path="/vice-dean/exams"              element={<DeanExamsPage />} />
    <Route path="/vice-dean/announcements"      element={<ViceDeanAnnouncementsPage />} />
    <Route path="/vice-dean/teachers"          element={<ViceDeanTeachersPage />} />
    <Route path="/vice-dean/reports"            element={<ViceDeanReportsPage />} />
    <Route path="/vice-dean/ai-assistant"       element={<AIAssistantPage />} />
    <Route path="/vice-dean/calendar"           element={<AcademicCalendarPage />} />
    <Route path="/vice-dean/rating-periods"     element={<RatingPeriodsPage />} />
    <Route path="/vice-dean/profile"            element={<ProfilePage />} />
    <Route path="/vice-dean/notifications"      element={<NotificationsPage />} />
    <Route path="/vice-dean/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/vice-dean/students/:studentId" element={<StudentProfilePage />} />
  </>
);
