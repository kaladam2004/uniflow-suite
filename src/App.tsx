import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { RoleAwareLayout } from "@/components/layout/RoleAwareLayout";
import { SmartLayout } from "@/components/smart/SmartLayout";

import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import ChangePassword from "./pages/auth/ChangePassword";
import Dashboard from "./pages/Dashboard";
import FacultiesPage from "./pages/admin/FacultiesPage";
import DepartmentsPage from "./pages/admin/DepartmentsPage";
import GroupsPage from "./pages/admin/GroupsPage";
import ClassroomsPage from "./pages/admin/ClassroomsPage";
import AcademicCalendarPage from "./pages/admin/AcademicCalendarPage";
import StudentsPage from "./pages/admin/StudentsPage";
import UsersPage from "./pages/admin/UsersPage";
import SubjectsPage from "./pages/admin/SubjectsPage";
import CurriculumPlansPage from "./pages/admin/CurriculumPlansPage";
import AuditLogsPage from "./pages/admin/AuditLogsPage";
import SchedulePage from "./pages/SchedulePage";
import JournalPage from "./pages/JournalPage";
import RatingsPage from "./pages/RatingsPage";
import ExamsPage from "./pages/ExamsPage";
import ResultsPage from "./pages/ResultsPage";
import TeacherProfilePage from "./pages/TeacherProfilePage";
import StudentProfilePage from "./pages/StudentProfilePage";
import ContractsPage from "./pages/ContractsPage";
import LibraryPage from "./pages/LibraryPage";
import DormitoryPage from "./pages/DormitoryPage";
import ParentPortalPage from "./pages/ParentPortalPage";
import RegistrarPage from "./pages/RegistrarPage";
import RatingPeriodsPage from "./pages/RatingPeriodsPage";
import CuratorDashboardPage from "./pages/CuratorDashboardPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import HomeworkPage from "./pages/HomeworkPage";
import SyllabusPage from "./pages/SyllabusPage";
import TranscriptPage from "./pages/TranscriptPage";
import HeadOfDepartmentPage from "./pages/HeadOfDepartmentPage";
import TestCenterDashboard from "./pages/TestCenterDashboard";
import TestCenterAdminDashboard from "./pages/TestCenterAdminDashboard";
import LibrarianDashboard from "./pages/LibrarianDashboard";
import DormitoryManagerDashboard from "./pages/DormitoryManagerDashboard";
import ExamManagerDashboard from "./pages/ExamManagerDashboard";
import AcademicCouncilDashboard from "./pages/AcademicCouncilDashboard";
import { UnifiedAISystem } from "./components/ai/UnifiedAISystem";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import RolesPage from "./pages/admin/RolesPage";
import SettingsPage from "./pages/admin/SettingsPage";
import ApprovalInboxPage from "./pages/admin/ApprovalInboxPage";
import ImportExportPage from "./pages/admin/ImportExportPage";
import AISettingsPage from "./pages/admin/AISettingsPage";
import BlockedStudentsPage from "./pages/BlockedStudentsPage";
import DormitoryWaitingListPage from "./pages/dormitory/DormitoryWaitingListPage";
import StudentForumPage from "./pages/student/StudentForumPage";
import StudentBadgesPage from "./pages/student/StudentBadgesPage";
import MyCoursesPage from "./pages/MyCoursesPage";
import CourseDetailPage from "./pages/CourseDetailPage";
import StudentExamsPage from "./pages/student/StudentExamsPage";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentResultsPage from "./pages/student/StudentResultsPage";
import StudentRatingsPage from "./pages/student/StudentRatingsPage";
import TeacherQuizListPage from "./pages/teacher/TeacherQuizListPage";
import TeacherQuizBuilderPage from "./pages/teacher/TeacherQuizBuilderPage";
import TeacherQuizDetailPage from "./pages/teacher/TeacherQuizDetailPage";
import StudentQuizListPage from "./pages/student/StudentQuizListPage";
import StudentQuizPlayPage from "./pages/student/StudentQuizPlayPage";
import SuperAdminDashboard from "./pages/super-admin/SuperAdminDashboard";
import RectorDashboard from "./pages/rector/RectorDashboard";
import RectorFacultiesPage from "./pages/rector/RectorFacultiesPage";
import RectorPerformancePage from "./pages/rector/RectorPerformancePage";
import RectorStaffPage from "./pages/rector/RectorStaffPage";
import RectorOrdersPage from "./pages/rector/RectorOrdersPage";
import RectorStrategicReportsPage from "./pages/rector/RectorStrategicReportsPage";
import DeanDashboardPage from "./pages/dean/DeanDashboardPage";
import DeanDepartmentsPage from "./pages/dean/DeanDepartmentsPage";
import DeanGroupsPage from "./pages/dean/DeanGroupsPage";
import DeanStudentsPage from "./pages/dean/DeanStudentsPage";
import DeanTeachersPage from "./pages/dean/DeanTeachersPage";
import DeanCurriculumPage from "./pages/dean/DeanCurriculumPage";
import DeanPerformancePage from "./pages/dean/DeanPerformancePage";
import DeanExamsPage from "./pages/dean/DeanExamsPage";
import DeanApprovalsPage from "./pages/dean/DeanApprovalsPage";
import DeanContractsPage from "./pages/dean/DeanContractsPage";
import DeanAnnouncementsPage from "./pages/dean/DeanAnnouncementsPage";
import DeanReportsPage from "./pages/dean/DeanReportsPage";
import DeanOrdersPage from "./pages/dean/DeanOrdersPage";
import ViceDeanDashboardPage from "./pages/vice-dean/ViceDeanDashboardPage";
import ViceDeanApprovalsPage from "./pages/vice-dean/ViceDeanApprovalsPage";
import ViceDeanContractsPage from "./pages/vice-dean/ViceDeanContractsPage";
import ViceDeanAttendancePage from "./pages/vice-dean/ViceDeanAttendancePage";
import ViceDeanGroupsPage from "./pages/vice-dean/ViceDeanGroupsPage";
import ViceDeanStudentsPage from "./pages/vice-dean/ViceDeanStudentsPage";
import ViceDeanAtRiskPage from "./pages/vice-dean/ViceDeanAtRiskPage";
import ViceDeanPerformancePage from "./pages/vice-dean/ViceDeanPerformancePage";
import ViceDeanCurriculumPage from "./pages/vice-dean/ViceDeanCurriculumPage";
import ViceDeanAnnouncementsPage from "./pages/vice-dean/ViceDeanAnnouncementsPage";
import ViceDeanReportsPage from "./pages/vice-dean/ViceDeanReportsPage";
import ViceDeanApprovalHistoryPage from "./pages/vice-dean/ViceDeanApprovalHistoryPage";
import ViceDeanAISchedulePage from "./pages/vice-dean/ViceDeanAISchedulePage";
import HodTeachersPage from "./pages/head-of-department/HodTeachersPage";
import HodLoadsPage from "./pages/head-of-department/HodLoadsPage";
import HodSyllabiPage from "./pages/head-of-department/HodSyllabiPage";
import HodSubjectsPage from "./pages/head-of-department/HodSubjectsPage";
import HodPerformancePage from "./pages/head-of-department/HodPerformancePage";
import HodPlaceholderPage from "./pages/head-of-department/HodPlaceholderPage";
import HodSchedulePage from "./pages/head-of-department/HodSchedulePage";
import HodJournalsPage from "./pages/head-of-department/HodJournalsPage";
import HodReportsPage from "./pages/head-of-department/HodReportsPage";
import HodAIAssistantPage from "./pages/head-of-department/HodAIAssistantPage";
import TeacherGroupsPage from "./pages/teacher/TeacherGroupsPage";
import TeacherSchedulePage from "./pages/teacher/TeacherSchedulePage";
import TeacherReportsPage from "./pages/teacher/TeacherReportsPage";
import CuratorStudentsPage from "./pages/curator/CuratorStudentsPage";
import CuratorAttendancePage from "./pages/curator/CuratorAttendancePage";
import CuratorNbPage from "./pages/curator/CuratorNbPage";
import CuratorContractsPage from "./pages/curator/CuratorContractsPage";
import CuratorRiskPage from "./pages/curator/CuratorRiskPage";
import ParentChildrenPage from "./pages/parent/ParentChildrenPage";
import ParentPerformancePage from "./pages/parent/ParentPerformancePage";
import ParentAttendancePage from "./pages/parent/ParentAttendancePage";
import ParentSchedulePage from "./pages/parent/ParentSchedulePage";
import ParentContractsPage from "./pages/parent/ParentContractsPage";
import RegistrarAdmissionPage from "./pages/registrar/RegistrarAdmissionPage";
import RegistrarOrdersPage from "./pages/registrar/RegistrarOrdersPage";
import RegistrarArchivesPage from "./pages/registrar/RegistrarArchivesPage";
import LibrarianSubmissionsPage from "./pages/librarian/LibrarianSubmissionsPage";
import LibrarianReadersPage from "./pages/librarian/LibrarianReadersPage";
import LibrarianReportsPage from "./pages/librarian/LibrarianReportsPage";
import DormitoryBuildingsPage from "./pages/dormitory/DormitoryBuildingsPage";
import DormitoryRoomsPage from "./pages/dormitory/DormitoryRoomsPage";
import DormitoryResidentsPage from "./pages/dormitory/DormitoryResidentsPage";
import DormitoryApplicationsPage from "./pages/dormitory/DormitoryApplicationsPage";
import DormitoryPaymentsPage from "./pages/dormitory/DormitoryPaymentsPage";
import ExamSessionsPage from "./pages/exam-manager/ExamSessionsPage";
import ExamEligibilityPage from "./pages/exam-manager/ExamEligibilityPage";
import ExamOralEntryPage from "./pages/exam-manager/ExamOralEntryPage";
import ExamRetakesPage from "./pages/exam-manager/ExamRetakesPage";
import ExamExportsPage from "./pages/exam-manager/ExamExportsPage";
import TestCenterSessionsPage from "./pages/test-center/TestCenterSessionsPage";
import TestCenterStudentsPage from "./pages/test-center/TestCenterStudentsPage";
import TestCenterAnalyticsPage from "./pages/test-center/TestCenterAnalyticsPage";
import RolePlaceholderPage from "./pages/_shared/RolePlaceholderPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <TooltipProvider>
          <Routes>
            {/* Public auth routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Forced password change (still requires session) */}
            <Route
              path="/change-password"
              element={
                <ProtectedRoute>
                  <ChangePassword />
                </ProtectedRoute>
              }
            />

            {/* Role-dedicated workspaces (own shell, NOT inside AppLayout) */}
            <Route
              path="/super-admin"
              element={
                <ProtectedRoute roles={["super_admin"]}>
                  <SuperAdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* RECTOR workspace (own shell) */}
            <Route
              path="/rector"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rector/faculties"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorFacultiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rector/performance"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorPerformancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rector/staff"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorStaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rector/orders"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/rector/strategic-reports"
              element={
                <ProtectedRoute roles={["rector", "super_admin"]}>
                  <RectorStrategicReportsPage />
                </ProtectedRoute>
              }
            />

            {/* DEAN workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["dean", "super_admin"]}>
                  <SmartLayout role="dean" />
                </ProtectedRoute>
              }
            >
              <Route path="/dean" element={<DeanDashboardPage />} />
              <Route path="/dean/schedule" element={<SchedulePage />} />
              <Route path="/dean/departments" element={<DeanDepartmentsPage />} />
              <Route path="/dean/groups" element={<DeanGroupsPage />} />
              <Route path="/dean/students" element={<DeanStudentsPage />} />
              <Route path="/dean/teachers" element={<DeanTeachersPage />} />
              <Route path="/dean/curriculum" element={<DeanCurriculumPage />} />
              <Route path="/dean/performance" element={<DeanPerformancePage />} />
              <Route path="/dean/exams" element={<DeanExamsPage />} />
              <Route path="/dean/approvals" element={<DeanApprovalsPage />} />
              <Route path="/dean/contracts" element={<DeanContractsPage />} />
              <Route path="/dean/blocked" element={<BlockedStudentsPage />} />
              <Route path="/dean/announcements" element={<DeanAnnouncementsPage />} />
              <Route path="/dean/reports" element={<DeanReportsPage />} />
              <Route path="/dean/orders" element={<DeanOrdersPage />} />
              <Route path="/dean/calendar" element={<DeanReportsPage />} />
            </Route>

            {/* VICE_DEAN workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["vice_dean", "super_admin"]}>
                  <SmartLayout role="vice_dean" />
                </ProtectedRoute>
              }
            >
              <Route path="/vice-dean" element={<ViceDeanDashboardPage />} />
              <Route path="/vice-dean/schedule" element={<SchedulePage />} />
              <Route path="/vice-dean/ai-schedule" element={<ViceDeanAISchedulePage />} />
              <Route path="/vice-dean/approvals" element={<ViceDeanApprovalsPage />} />
              <Route path="/vice-dean/contracts" element={<ViceDeanContractsPage />} />
              <Route path="/vice-dean/attendance" element={<ViceDeanAttendancePage />} />
              <Route path="/vice-dean/groups" element={<ViceDeanGroupsPage />} />
              <Route path="/vice-dean/students" element={<ViceDeanStudentsPage />} />
              <Route path="/vice-dean/at-risk" element={<ViceDeanAtRiskPage />} />
              <Route path="/vice-dean/blocked" element={<BlockedStudentsPage />} />
              <Route path="/vice-dean/performance" element={<ViceDeanPerformancePage />} />
              <Route path="/vice-dean/curriculum" element={<ViceDeanCurriculumPage />} />
              <Route path="/vice-dean/announcements" element={<ViceDeanAnnouncementsPage />} />
              <Route path="/vice-dean/reports" element={<ViceDeanReportsPage />} />
              <Route path="/vice-dean/approval-history" element={<ViceDeanApprovalHistoryPage />} />
              <Route path="/vice-dean/calendar" element={<ViceDeanReportsPage />} />
            </Route>

            {/* HEAD_OF_DEPARTMENT workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["head_of_department", "super_admin"]}>
                  <SmartLayout role="head_of_department" />
                </ProtectedRoute>
              }
            >
              <Route path="/head-of-department" element={<HeadOfDepartmentPage />} />
              <Route path="/hod/teachers" element={<HodTeachersPage />} />
              <Route path="/hod/loads" element={<HodLoadsPage />} />
              <Route path="/hod/syllabi" element={<HodSyllabiPage />} />
              <Route path="/hod/subjects" element={<HodSubjectsPage />} />
              <Route path="/hod/curriculum" element={<HodPlaceholderPage title="Нақшаи таълимии кафедра" />} />
              <Route path="/hod/performance" element={<HodPerformancePage />} />
              <Route path="/hod/exams" element={<HodPlaceholderPage title="Имтиҳонҳои кафедра" />} />
              <Route path="/hod/schedule" element={<HodSchedulePage />} />
              <Route path="/hod/journals" element={<HodJournalsPage />} />
              <Route path="/hod/reports" element={<HodReportsPage />} />
              <Route path="/hod/announcements" element={<AnnouncementsPage />} />
              <Route path="/hod/ai-assistant" element={<HodAIAssistantPage />} />
            </Route>

            {/* TEACHER workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["teacher", "super_admin"]}>
                  <SmartLayout role="teacher" />
                </ProtectedRoute>
              }
            >
              <Route path="/teacher" element={<TeacherDashboard />} />
              <Route path="/teacher/schedule" element={<TeacherSchedulePage />} />
              <Route path="/teacher/groups" element={<TeacherGroupsPage />} />
              <Route path="/teacher/journal" element={<JournalPage />} />
              <Route path="/teacher/syllabus" element={<SyllabusPage />} />
              <Route path="/teacher/homework" element={<HomeworkPage />} />
              <Route path="/teacher/ratings" element={<RatingsPage />} />
              <Route path="/teacher/exams" element={<ExamsPage />} />
              <Route path="/teacher/results" element={<ResultsPage />} />
              <Route path="/teacher/quizzes" element={<TeacherQuizListPage />} />
              <Route path="/teacher/quizzes/new" element={<TeacherQuizBuilderPage />} />
              <Route path="/teacher/quizzes/:id" element={<TeacherQuizDetailPage />} />
              <Route path="/teacher/reports" element={<TeacherReportsPage />} />
              <Route path="/teacher/library" element={<LibraryPage />} />
              <Route path="/teacher/announcements" element={<AnnouncementsPage />} />
            </Route>

            {/* CURATOR workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["curator", "super_admin"]}>
                  <SmartLayout role="curator" />
                </ProtectedRoute>
              }
            >
              <Route path="/curator" element={<CuratorDashboardPage />} />
              <Route path="/curator/students" element={<CuratorStudentsPage />} />
              <Route path="/curator/attendance" element={<CuratorAttendancePage />} />
              <Route path="/curator/nb" element={<CuratorNbPage />} />
              <Route path="/curator/contracts" element={<CuratorContractsPage />} />
              <Route path="/curator/risk" element={<CuratorRiskPage />} />
              <Route path="/curator/performance" element={<RatingsPage />} />
              <Route path="/curator/schedule" element={<SchedulePage />} />
              <Route path="/curator/homework" element={<HomeworkPage />} />
              <Route path="/curator/journal" element={<JournalPage />} />
              <Route path="/curator/announcements" element={<AnnouncementsPage />} />
            </Route>

            {/* STUDENT workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["student"]}>
                  <SmartLayout role="student" />
                </ProtectedRoute>
              }
            >
              <Route path="/student" element={<Dashboard />} />
              <Route path="/student/courses" element={<MyCoursesPage />} />
              <Route path="/student/courses/:id" element={<CourseDetailPage />} />
              <Route path="/student/schedule" element={<SchedulePage />} />
              <Route path="/student/journal" element={<JournalPage />} />
              <Route path="/student/homework" element={<HomeworkPage />} />
              <Route path="/student/exams" element={<StudentExamsPage />} />
              <Route path="/student/results" element={<StudentResultsPage />} />
              <Route path="/student/ratings" element={<StudentRatingsPage />} />
              <Route path="/student/quizzes" element={<StudentQuizListPage />} />
              <Route path="/student/quizzes/:id/play" element={<StudentQuizPlayPage />} />
              <Route path="/student/transcript" element={<TranscriptPage />} />
              <Route path="/student/contracts" element={<ContractsPage />} />
              <Route path="/student/library" element={<LibraryPage />} />
              <Route path="/student/dormitory" element={<DormitoryPage />} />
              <Route path="/student/forum" element={<StudentForumPage />} />
              <Route path="/student/badges" element={<StudentBadgesPage />} />
              <Route path="/student/announcements" element={<AnnouncementsPage />} />
              <Route path="/student/notifications" element={<NotificationsPage />} />
              <Route path="/student/profile" element={<StudentProfilePage />} />
            </Route>

            {/* PARENT workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["parent", "super_admin"]}>
                  <SmartLayout role="parent" />
                </ProtectedRoute>
              }
            >
              <Route path="/parent" element={<ParentPortalPage />} />
              <Route path="/parent/children" element={<ParentChildrenPage />} />
              <Route path="/parent/performance" element={<ParentPerformancePage />} />
              <Route path="/parent/attendance" element={<ParentAttendancePage />} />
              <Route path="/parent/schedule" element={<ParentSchedulePage />} />
              <Route path="/parent/contracts" element={<ParentContractsPage />} />
              <Route path="/parent/transcript" element={<TranscriptPage />} />
              <Route path="/parent/announcements" element={<AnnouncementsPage />} />
              <Route path="/parent/notifications" element={<NotificationsPage />} />
              <Route path="/parent/profile" element={<ProfilePage />} />
            </Route>

            {/* REGISTRAR workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["registrar", "super_admin"]}>
                  <SmartLayout role="registrar" />
                </ProtectedRoute>
              }
            >
              <Route path="/registrar" element={<RegistrarPage />} />
              <Route path="/registrar/admission" element={<RegistrarAdmissionPage />} />
              <Route path="/registrar/students" element={<StudentsPage />} />
              <Route path="/registrar/orders" element={<RegistrarOrdersPage />} />
              <Route path="/registrar/archives" element={<RegistrarArchivesPage />} />
              <Route path="/registrar/transcripts" element={<TranscriptPage />} />
              <Route path="/registrar/contracts" element={<ContractsPage />} />
              <Route path="/registrar/groups" element={<GroupsPage />} />
              <Route path="/registrar/faculties" element={<FacultiesPage />} />
              <Route path="/registrar/announcements" element={<AnnouncementsPage />} />
              <Route path="/registrar/notifications" element={<NotificationsPage />} />
              <Route path="/registrar/profile" element={<ProfilePage />} />
            </Route>

            {/* LIBRARIAN workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["librarian", "super_admin"]}>
                  <SmartLayout role="librarian" />
                </ProtectedRoute>
              }
            >
              <Route path="/librarian" element={<LibrarianDashboard />} />
              <Route path="/librarian/catalog" element={<LibraryPage />} />
              <Route path="/librarian/submissions" element={<LibrarianSubmissionsPage />} />
              <Route path="/librarian/loans" element={<LibrarianSubmissionsPage />} />
              <Route path="/librarian/readers" element={<LibrarianReadersPage />} />
              <Route path="/librarian/reports" element={<LibrarianReportsPage />} />
              <Route path="/librarian/announcements" element={<AnnouncementsPage />} />
              <Route path="/librarian/notifications" element={<NotificationsPage />} />
              <Route path="/librarian/profile" element={<ProfilePage />} />
            </Route>

            {/* DORMITORY MANAGER workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["dormitory_manager", "super_admin"]}>
                  <SmartLayout role="dormitory_manager" />
                </ProtectedRoute>
              }
            >
              <Route path="/dormitory-manager" element={<DormitoryManagerDashboard />} />
              <Route path="/dormitory-manager/buildings" element={<DormitoryBuildingsPage />} />
              <Route path="/dormitory-manager/rooms" element={<DormitoryRoomsPage />} />
              <Route path="/dormitory-manager/residents" element={<DormitoryResidentsPage />} />
              <Route path="/dormitory-manager/applications" element={<DormitoryApplicationsPage />} />
              <Route path="/dormitory-manager/waiting-list" element={<DormitoryWaitingListPage />} />
              <Route path="/dormitory-manager/payments" element={<DormitoryPaymentsPage />} />
              <Route path="/dormitory-manager/announcements" element={<AnnouncementsPage />} />
              <Route path="/dormitory-manager/notifications" element={<NotificationsPage />} />
              <Route path="/dormitory-manager/profile" element={<ProfilePage />} />
            </Route>

            {/* EXAM MANAGER workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["exam_manager", "super_admin"]}>
                  <SmartLayout role="exam_manager" />
                </ProtectedRoute>
              }
            >
              <Route path="/exam-manager" element={<ExamManagerDashboard />} />
              <Route path="/exam-manager/sessions" element={<ExamSessionsPage />} />
              <Route path="/exam-manager/schedule" element={<SchedulePage />} />
              <Route path="/exam-manager/results" element={<ResultsPage />} />
              <Route path="/exam-manager/eligibility" element={<ExamEligibilityPage />} />
              <Route path="/exam-manager/oral-entry" element={<ExamOralEntryPage />} />
              <Route path="/exam-manager/retakes" element={<ExamRetakesPage />} />
              <Route path="/exam-manager/exports" element={<ExamExportsPage />} />
              <Route path="/exam-manager/proctors" element={<ExamManagerDashboard />} />
              <Route path="/exam-manager/halls" element={<ClassroomsPage />} />
              <Route path="/exam-manager/reports" element={<ExamExportsPage />} />
              <Route path="/exam-manager/announcements" element={<AnnouncementsPage />} />
              <Route path="/exam-manager/notifications" element={<NotificationsPage />} />
              <Route path="/exam-manager/profile" element={<ProfilePage />} />
            </Route>

            {/* TEST CENTER ADMIN workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["test_center_admin", "super_admin"]}>
                  <SmartLayout role="test_center_admin" />
                </ProtectedRoute>
              }
            >
              <Route path="/test-center" element={<TestCenterDashboard />} />
              <Route path="/test-center/quizzes" element={<TeacherQuizListPage />} />
              <Route path="/test-center/ai-builder" element={<TeacherQuizBuilderPage />} />
              <Route path="/test-center/sessions" element={<TestCenterSessionsPage />} />
              <Route path="/test-center/students" element={<TestCenterStudentsPage />} />
              <Route path="/test-center/analytics" element={<TestCenterAnalyticsPage />} />
              <Route path="/test-center/announcements" element={<AnnouncementsPage />} />
              <Route path="/test-center/notifications" element={<NotificationsPage />} />
              <Route path="/test-center/profile" element={<ProfilePage />} />
            </Route>

            {/* ACADEMIC COUNCIL workspace (own Smart shell) */}
            <Route
              element={
                <ProtectedRoute roles={["academic_council", "super_admin"]}>
                  <SmartLayout role="academic_council" />
                </ProtectedRoute>
              }
            >
              <Route path="/academic-council" element={<AcademicCouncilDashboard />} />
              <Route path="/academic-council/curriculum" element={<CurriculumPlansPage />} />
              <Route path="/academic-council/syllabi" element={<SyllabusPage />} />
              <Route path="/academic-council/subjects" element={<SubjectsPage />} />
              <Route path="/academic-council/results" element={<ResultsPage />} />
              <Route path="/academic-council/calendar" element={<AcademicCalendarPage />} />
              <Route path="/academic-council/announcements" element={<AnnouncementsPage />} />
              <Route path="/academic-council/notifications" element={<NotificationsPage />} />
              <Route path="/academic-council/profile" element={<ProfilePage />} />
            </Route>


            <Route
              element={
                <ProtectedRoute>
                  <RoleAwareLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route
                path="/teacher-dashboard"
                element={
                  <ProtectedRoute roles={["teacher", "head_of_department", "dean", "vice_dean", "curator", "super_admin"]}>
                    <TeacherDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/teacher-profile"
                element={
                  <ProtectedRoute roles={["teacher", "head_of_department", "dean", "vice_dean", "curator", "super_admin"]}>
                    <TeacherProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student-profile"
                element={
                  <ProtectedRoute roles={["student"]}>
                    <StudentProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Super admin */}
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/roles"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <RolesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/faculties"
                element={
                  <ProtectedRoute roles={["super_admin", "rector"]}>
                    <FacultiesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/departments"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "head_of_department"]}>
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/groups"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}>
                    <GroupsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/classrooms"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}>
                    <ClassroomsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/calendar"
                element={
                  <ProtectedRoute roles={["super_admin", "rector"]}>
                    <AcademicCalendarPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/students"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "registrar", "dean", "vice_dean", "head_of_department", "curator", "teacher"]}>
                    <StudentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/subjects"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "head_of_department"]}>
                    <SubjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/curriculum"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "vice_dean"]}>
                    <CurriculumPlansPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/audit-logs"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Phase 3-6 */}
              <Route path="/my-courses" element={
                <ProtectedRoute roles={["student"]}>
                  <MyCoursesPage />
                </ProtectedRoute>
              } />
              <Route path="/course-detail/:id" element={
                <ProtectedRoute roles={["student", "teacher", "head_of_department", "dean", "vice_dean"]}>
                  <CourseDetailPage />
                </ProtectedRoute>
              } />
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/journal" element={
                <ProtectedRoute roles={["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "curator", "student"]}>
                  <JournalPage />
                </ProtectedRoute>
              } />
              <Route path="/ratings" element={
                <ProtectedRoute roles={["super_admin", "teacher", "vice_dean", "dean", "head_of_department", "curator"]}>
                  <RatingsPage />
                </ProtectedRoute>
              } />
              <Route path="/exams" element={<ExamsPage />} />
              <Route path="/student-exams" element={
                <ProtectedRoute roles={["student"]}>
                  <StudentExamsPage />
                </ProtectedRoute>
              } />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/student-results" element={
                <ProtectedRoute roles={["student"]}>
                  <StudentResultsPage />
                </ProtectedRoute>
              } />
              <Route path="/student-ratings" element={
                <ProtectedRoute roles={["student"]}>
                  <StudentRatingsPage />
                </ProtectedRoute>
              } />
              <Route path="/contracts" element={<ContractsPage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/dormitory" element={<DormitoryPage />} />
              <Route path="/parent-portal" element={
                <ProtectedRoute roles={["parent"]}>
                  <ParentPortalPage />
                </ProtectedRoute>
              } />
              <Route path="/registrar" element={
                <ProtectedRoute roles={["super_admin", "registrar"]}>
                  <RegistrarPage />
                </ProtectedRoute>
              } />
              <Route path="/rating-periods" element={
                <ProtectedRoute roles={["super_admin", "dean", "vice_dean", "rector", "academic_council"]}>
                  <RatingPeriodsPage />
                </ProtectedRoute>
              } />
              <Route path="/curator-dashboard" element={
                <ProtectedRoute roles={["curator"]}>
                  <CuratorDashboardPage />
                </ProtectedRoute>
              } />
              <Route path="/announcements" element={<AnnouncementsPage />} />
              <Route path="/notifications/announcements" element={<Navigate to="/notifications" replace />} />
              <Route path="/homework" element={
                <ProtectedRoute roles={["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "student"]}>
                  <HomeworkPage />
                </ProtectedRoute>
              } />
              <Route path="/syllabus" element={
                <ProtectedRoute roles={["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "academic_council"]}>
                  <SyllabusPage />
                </ProtectedRoute>
              } />
              <Route path="/transcript" element={
                <ProtectedRoute roles={["super_admin", "student", "registrar", "dean", "vice_dean", "rector"]}>
                  <TranscriptPage />
                </ProtectedRoute>
              } />
              <Route path="/head-of-department" element={
                <ProtectedRoute roles={["head_of_department"]}>
                  <HeadOfDepartmentPage />
                </ProtectedRoute>
              } />
              <Route path="/admin/approval-inbox" element={
                <ProtectedRoute roles={["super_admin", "dean", "vice_dean"]}>
                  <ApprovalInboxPage />
                </ProtectedRoute>
              } />
              <Route path="/test-center" element={
                <ProtectedRoute roles={["test_center_admin", "super_admin"]}>
                  <TestCenterDashboard />
                </ProtectedRoute>
              } />

              {/* AI Quiz Generator (Teacher) */}
              <Route path="/teacher/quizzes" element={
                <ProtectedRoute roles={["teacher", "test_center_admin", "exam_manager", "super_admin"]}>
                  <TeacherQuizListPage />
                </ProtectedRoute>
              } />
              <Route path="/teacher/quizzes/new" element={
                <ProtectedRoute roles={["teacher", "test_center_admin", "exam_manager", "super_admin"]}>
                  <TeacherQuizBuilderPage />
                </ProtectedRoute>
              } />
              <Route path="/teacher/quizzes/:id" element={
                <ProtectedRoute roles={["teacher", "test_center_admin", "exam_manager", "super_admin"]}>
                  <TeacherQuizDetailPage />
                </ProtectedRoute>
              } />

              {/* AI Quiz (Student) */}
              <Route path="/student/quizzes" element={
                <ProtectedRoute roles={["student"]}>
                  <StudentQuizListPage />
                </ProtectedRoute>
              } />
              <Route path="/student/quizzes/:id/play" element={
                <ProtectedRoute roles={["student"]}>
                  <StudentQuizPlayPage />
                </ProtectedRoute>
              } />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
          <UnifiedAISystem />
          <Toaster />
          <Sonner position="top-right" />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
