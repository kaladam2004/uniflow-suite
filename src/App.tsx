import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SmartLayout } from "@/components/smart/SmartLayout";
import { UnifiedAISystem } from "./components/ai/UnifiedAISystem";

// ── Auth ──────────────────────────────────────────────────────────────────────
import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import ChangePassword from "./pages/auth/ChangePassword";

// ── Shared module pages ───────────────────────────────────────────────────────
import Dashboard from "./pages/Dashboard";
import ProfilePage from "./pages/ProfilePage";
import TeacherProfilePage from "./pages/TeacherProfilePage";
import NotificationsPage from "./pages/NotificationsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import SchedulePage from "./pages/SchedulePage";
import JournalPage from "./pages/JournalPage";
import TeacherJournalPage from "./pages/teacher/TeacherJournalPage";
import RatingsPage from "./pages/RatingsPage";
import ExamsPage from "./pages/ExamsPage";
import ResultsPage from "./pages/ResultsPage";
import ContractsPage from "./pages/ContractsPage";
import LibraryPage from "./pages/LibraryPage";
import DormitoryPage from "./pages/DormitoryPage";
import HomeworkPage from "./pages/HomeworkPage";
import SyllabusPage from "./pages/SyllabusPage";
import TranscriptPage from "./pages/TranscriptPage";
import RatingPeriodsPage from "./pages/RatingPeriodsPage";
import BlockedStudentsPage from "./pages/BlockedStudentsPage";
import MyCoursesPage from "./pages/MyCoursesPage";
import CourseDetailPage from "./pages/CourseDetailPage";

// ── Admin / org pages ─────────────────────────────────────────────────────────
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
import RolesPage from "./pages/admin/RolesPage";
import SettingsPage from "./pages/admin/SettingsPage";
import ApprovalInboxPage from "./pages/admin/ApprovalInboxPage";
import ImportExportPage from "./pages/admin/ImportExportPage";
import AISettingsPage from "./pages/admin/AISettingsPage";

// ── Super Admin ───────────────────────────────────────────────────────────────
import SuperAdminDashboard from "./pages/super-admin/SuperAdminDashboard";
import SystemBackupPage from "./pages/super-admin/SystemBackupPage";

// ── Rector ────────────────────────────────────────────────────────────────────
import RectorDashboard from "./pages/rector/RectorDashboard";
import RectorFacultiesPage from "./pages/rector/RectorFacultiesPage";
import RectorPerformancePage from "./pages/rector/RectorPerformancePage";
import RectorStaffPage from "./pages/rector/RectorStaffPage";
import RectorOrdersPage from "./pages/rector/RectorOrdersPage";
import RectorStrategicReportsPage from "./pages/rector/RectorStrategicReportsPage";

// ── Academic Council ──────────────────────────────────────────────────────────
import AcademicCouncilDashboard from "./pages/AcademicCouncilDashboard";

// ── Dean ──────────────────────────────────────────────────────────────────────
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

// ── Vice Dean ─────────────────────────────────────────────────────────────────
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
import ViceDeanSchedulePage from "./pages/vice-dean/ViceDeanSchedulePage";

// ── Head of Department ────────────────────────────────────────────────────────
import HeadOfDepartmentPage from "./pages/HeadOfDepartmentPage";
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

// ── Teacher ───────────────────────────────────────────────────────────────────
import TeacherDashboard from "./pages/TeacherDashboard";
import TeacherGroupsPage from "./pages/teacher/TeacherGroupsPage";
import TeacherSchedulePage from "./pages/teacher/TeacherSchedulePage";
import TeacherReportsPage from "./pages/teacher/TeacherReportsPage";
import TeacherQuizListPage from "./pages/teacher/TeacherQuizListPage";
import TeacherQuizBuilderPage from "./pages/teacher/TeacherQuizBuilderPage";
import TeacherQuizDetailPage from "./pages/teacher/TeacherQuizDetailPage";

// ── Curator ───────────────────────────────────────────────────────────────────
import CuratorDashboardPage from "./pages/CuratorDashboardPage";
import CuratorStudentsPage from "./pages/curator/CuratorStudentsPage";
import CuratorAttendancePage from "./pages/curator/CuratorAttendancePage";
import CuratorSchedulePage from "./pages/curator/CuratorSchedulePage";
import CuratorJournalPage from "./pages/curator/CuratorJournalPage";
import CuratorHomeworkPage from "./pages/curator/CuratorHomeworkPage";
import CuratorRatingsPage from "./pages/curator/CuratorRatingsPage";

// ── Student ───────────────────────────────────────────────────────────────────
import StudentProfilePage from "./pages/StudentProfilePage";
import StudentExamsPage from "./pages/student/StudentExamsPage";
import StudentResultsPage from "./pages/student/StudentResultsPage";
import StudentRatingsPage from "./pages/student/StudentRatingsPage";
import StudentQuizListPage from "./pages/student/StudentQuizListPage";
import StudentQuizPlayPage from "./pages/student/StudentQuizPlayPage";
import StudentForumPage from "./pages/student/StudentForumPage";
import StudentBadgesPage from "./pages/student/StudentBadgesPage";

// ── Parent ────────────────────────────────────────────────────────────────────
import ParentPortalPage from "./pages/ParentPortalPage";
import ParentChildrenPage from "./pages/parent/ParentChildrenPage";
import ParentPerformancePage from "./pages/parent/ParentPerformancePage";
import ParentAttendancePage from "./pages/parent/ParentAttendancePage";
import ParentSchedulePage from "./pages/parent/ParentSchedulePage";
import ParentContractsPage from "./pages/parent/ParentContractsPage";

// ── Registrar ─────────────────────────────────────────────────────────────────
import RegistrarPage from "./pages/RegistrarPage";
import RegistrarAdmissionPage from "./pages/registrar/RegistrarAdmissionPage";
import RegistrarOrdersPage from "./pages/registrar/RegistrarOrdersPage";
import RegistrarArchivesPage from "./pages/registrar/RegistrarArchivesPage";

// ── Librarian ─────────────────────────────────────────────────────────────────
import LibrarianDashboard from "./pages/LibrarianDashboard";
import LibrarianSubmissionsPage from "./pages/librarian/LibrarianSubmissionsPage";
import LibrarianLoansPage from "./pages/librarian/LibrarianLoansPage";
import LibrarianReadersPage from "./pages/librarian/LibrarianReadersPage";
import LibrarianReportsPage from "./pages/librarian/LibrarianReportsPage";
import LibrarianBooksPage from "./pages/librarian/LibrarianBooksPage";
import LibraryAIChatPage from "./pages/library/LibraryAIChatPage";

// ── Dormitory Manager ─────────────────────────────────────────────────────────
import DormitoryManagerDashboard from "./pages/DormitoryManagerDashboard";
import DormitoryBuildingsPage from "./pages/dormitory/DormitoryBuildingsPage";
import DormitoryRoomsPage from "./pages/dormitory/DormitoryRoomsPage";
import DormitoryResidentsPage from "./pages/dormitory/DormitoryResidentsPage";
import DormitoryApplicationsPage from "./pages/dormitory/DormitoryApplicationsPage";
import DormitoryWaitingListPage from "./pages/dormitory/DormitoryWaitingListPage";
import DormitoryPaymentsPage from "./pages/dormitory/DormitoryPaymentsPage";

// ── Exam Manager ──────────────────────────────────────────────────────────────
import ExamManagerDashboard from "./pages/ExamManagerDashboard";
import ExamSessionsPage from "./pages/exam-manager/ExamSessionsPage";
import ExamEligibilityPage from "./pages/exam-manager/ExamEligibilityPage";
import ExamOralEntryPage from "./pages/exam-manager/ExamOralEntryPage";
import ExamRetakesPage from "./pages/exam-manager/ExamRetakesPage";
import ExamExportsPage from "./pages/exam-manager/ExamExportsPage";

// ── Test Center ───────────────────────────────────────────────────────────────
import TestCenterDashboard from "./pages/TestCenterDashboard";
import TestCenterSessionsPage from "./pages/test-center/TestCenterSessionsPage";
import TestCenterStudentsPage from "./pages/test-center/TestCenterStudentsPage";
import TestCenterAnalyticsPage from "./pages/test-center/TestCenterAnalyticsPage";

// ── Other ─────────────────────────────────────────────────────────────────────
import RolePlaceholderPage from "./pages/_shared/RolePlaceholderPage";
import AIAssistantPage from "./pages/_shared/AIAssistantPage";
import SmartProfileRouter from "./pages/_shared/SmartProfileRouter";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <TooltipProvider>
          <Routes>

            {/* ── Public auth routes ─────────────────────────────────────── */}
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/" element={<Navigate to="/login" replace />} />

            {/* ══════════════════════════════════════════════════════════════
                SUPER ADMIN  /super-admin/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["super_admin"]}><SmartLayout role="super_admin" /></ProtectedRoute>}>
              <Route path="/super-admin"                element={<SuperAdminDashboard />} />
              <Route path="/super-admin/users"          element={<UsersPage />} />
              <Route path="/super-admin/roles"          element={<RolesPage />} />
              <Route path="/super-admin/faculties"      element={<FacultiesPage />} />
              <Route path="/super-admin/departments"    element={<DepartmentsPage />} />
              <Route path="/super-admin/groups"         element={<GroupsPage />} />
              <Route path="/super-admin/classrooms"     element={<ClassroomsPage />} />
              <Route path="/super-admin/subjects"       element={<SubjectsPage />} />
              <Route path="/super-admin/curriculum"     element={<CurriculumPlansPage />} />
              <Route path="/super-admin/syllabus"       element={<SyllabusPage />} />
              <Route path="/super-admin/homework"       element={<HomeworkPage />} />
              <Route path="/super-admin/schedule"       element={<SchedulePage />} />
              <Route path="/super-admin/journal"        element={<JournalPage />} />
              <Route path="/super-admin/ratings"        element={<RatingsPage />} />
              <Route path="/super-admin/exams"          element={<ExamsPage />} />
              <Route path="/super-admin/results"        element={<ResultsPage />} />
              <Route path="/super-admin/contracts"      element={<ContractsPage />} />
              <Route path="/super-admin/library"        element={<LibraryPage />} />
              <Route path="/super-admin/dormitory"      element={<DormitoryPage />} />
              <Route path="/super-admin/announcements"  element={<AnnouncementsPage />} />
              <Route path="/super-admin/audit-logs"     element={<AuditLogsPage />} />
              <Route path="/super-admin/calendar"       element={<AcademicCalendarPage />} />
              <Route path="/super-admin/approvals"      element={<ApprovalInboxPage />} />
              <Route path="/super-admin/import-export"  element={<ImportExportPage />} />
              <Route path="/super-admin/ai-settings"    element={<AISettingsPage />} />
              <Route path="/super-admin/settings"       element={<SettingsPage />} />
              <Route path="/super-admin/backup"         element={<SystemBackupPage />} />
              <Route path="/super-admin/ai-assistant"   element={<AIAssistantPage />} />
              <Route path="/super-admin/profile"        element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                RECTOR  /rector/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["rector", "super_admin"]}><SmartLayout role="rector" /></ProtectedRoute>}>
              <Route path="/rector"                     element={<RectorDashboard />} />
              <Route path="/rector/faculties"           element={<RectorFacultiesPage />} />
              <Route path="/rector/performance"         element={<RectorPerformancePage />} />
              <Route path="/rector/staff"               element={<RectorStaffPage />} />
              <Route path="/rector/orders"              element={<RectorOrdersPage />} />
              <Route path="/rector/strategic-reports"   element={<RectorStrategicReportsPage />} />
              <Route path="/rector/curriculum"          element={<CurriculumPlansPage />} />
              <Route path="/rector/calendar"            element={<AcademicCalendarPage />} />
              <Route path="/rector/exams"               element={<ExamsPage />} />
              <Route path="/rector/announcements"       element={<AnnouncementsPage />} />
              <Route path="/rector/transcript"          element={<TranscriptPage />} />
              <Route path="/rector/audit-logs"          element={<AuditLogsPage />} />
              <Route path="/rector/rating-periods"      element={<RatingPeriodsPage />} />
              <Route path="/rector/ai-assistant"        element={<AIAssistantPage />} />
              <Route path="/rector/profile"             element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                ACADEMIC COUNCIL  /academic-council/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["academic_council", "super_admin"]}><SmartLayout role="academic_council" /></ProtectedRoute>}>
              <Route path="/academic-council"                   element={<AcademicCouncilDashboard />} />
              <Route path="/academic-council/curriculum"        element={<CurriculumPlansPage />} />
              <Route path="/academic-council/syllabi"           element={<SyllabusPage />} />
              <Route path="/academic-council/subjects"          element={<SubjectsPage />} />
              <Route path="/academic-council/results"           element={<ResultsPage />} />
              <Route path="/academic-council/calendar"          element={<AcademicCalendarPage />} />
              <Route path="/academic-council/announcements"     element={<AnnouncementsPage />} />
              <Route path="/academic-council/notifications"     element={<NotificationsPage />} />
              <Route path="/academic-council/profile"           element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                DEAN  /dean/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["dean", "super_admin"]}><SmartLayout role="dean" /></ProtectedRoute>}>
              <Route path="/dean"                   element={<DeanDashboardPage />} />
              <Route path="/dean/departments"       element={<DeanDepartmentsPage />} />
              <Route path="/dean/groups"            element={<DeanGroupsPage />} />
              <Route path="/dean/students"          element={<DeanStudentsPage />} />
              <Route path="/dean/teachers"          element={<DeanTeachersPage />} />
              <Route path="/dean/schedule"          element={<SchedulePage />} />
              <Route path="/dean/curriculum"        element={<DeanCurriculumPage />} />
              <Route path="/dean/performance"       element={<DeanPerformancePage />} />
              <Route path="/dean/exams"             element={<DeanExamsPage />} />
              <Route path="/dean/approvals"         element={<DeanApprovalsPage />} />
              <Route path="/dean/contracts"         element={<DeanContractsPage />} />
              <Route path="/dean/blocked"           element={<BlockedStudentsPage />} />
              <Route path="/dean/announcements"     element={<DeanAnnouncementsPage />} />
              <Route path="/dean/reports"           element={<DeanReportsPage />} />
              <Route path="/dean/orders"            element={<DeanOrdersPage />} />
              <Route path="/dean/calendar"          element={<AcademicCalendarPage />} />
              <Route path="/dean/ai-assistant"      element={<AIAssistantPage />} />
              <Route path="/dean/profile"           element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                VICE DEAN  /vice-dean/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["vice_dean", "super_admin"]}><SmartLayout role="vice_dean" /></ProtectedRoute>}>
              <Route path="/vice-dean"                    element={<ViceDeanDashboardPage />} />
              <Route path="/vice-dean/schedule"           element={<ViceDeanSchedulePage />} />
              <Route path="/vice-dean/ai-schedule"        element={<ViceDeanAISchedulePage />} />
              <Route path="/vice-dean/approvals"          element={<ViceDeanApprovalsPage />} />
              <Route path="/vice-dean/contracts"          element={<ViceDeanContractsPage />} />
              <Route path="/vice-dean/attendance"         element={<ViceDeanAttendancePage />} />
              <Route path="/vice-dean/groups"             element={<ViceDeanGroupsPage />} />
              <Route path="/vice-dean/students"           element={<ViceDeanStudentsPage />} />
              <Route path="/vice-dean/at-risk"            element={<ViceDeanAtRiskPage />} />
              <Route path="/vice-dean/blocked"            element={<BlockedStudentsPage />} />
              <Route path="/vice-dean/performance"        element={<ViceDeanPerformancePage />} />
              <Route path="/vice-dean/curriculum"         element={<ViceDeanCurriculumPage />} />
              <Route path="/vice-dean/announcements"      element={<ViceDeanAnnouncementsPage />} />
              <Route path="/vice-dean/reports"            element={<ViceDeanReportsPage />} />
              <Route path="/vice-dean/approval-history"   element={<ViceDeanApprovalHistoryPage />} />
              <Route path="/vice-dean/calendar"           element={<AcademicCalendarPage />} />
              <Route path="/vice-dean/ai-assistant"       element={<AIAssistantPage />} />
              <Route path="/vice-dean/profile"            element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                HEAD OF DEPARTMENT  /hod/*
                Legacy redirect: /head-of-department → /hod
            ══════════════════════════════════════════════════════════════ */}
            <Route path="/head-of-department" element={<Navigate to="/hod" replace />} />
            <Route element={<ProtectedRoute roles={["head_of_department", "super_admin"]}><SmartLayout role="head_of_department" /></ProtectedRoute>}>
              <Route path="/hod"                  element={<HeadOfDepartmentPage />} />
              <Route path="/hod/teachers"         element={<HodTeachersPage />} />
              <Route path="/hod/loads"            element={<HodLoadsPage />} />
              <Route path="/hod/syllabi"          element={<HodSyllabiPage />} />
              <Route path="/hod/subjects"         element={<HodSubjectsPage />} />
              <Route path="/hod/curriculum"       element={<HodPlaceholderPage title="Нақшаи таълимии кафедра" />} />
              <Route path="/hod/performance"      element={<HodPerformancePage />} />
              <Route path="/hod/exams"            element={<HodPlaceholderPage title="Имтиҳонҳои кафедра" />} />
              <Route path="/hod/schedule"         element={<HodSchedulePage />} />
              <Route path="/hod/journals"         element={<HodJournalsPage />} />
              <Route path="/hod/reports"          element={<HodReportsPage />} />
              <Route path="/hod/announcements"    element={<AnnouncementsPage />} />
              <Route path="/hod/ai-assistant"     element={<HodAIAssistantPage />} />
              <Route path="/hod/profile"          element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                TEACHER  /teacher/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["teacher", "super_admin"]}><SmartLayout role="teacher" /></ProtectedRoute>}>
              <Route path="/teacher"                  element={<TeacherDashboard />} />
              <Route path="/teacher/schedule"         element={<TeacherSchedulePage />} />
              <Route path="/teacher/groups"           element={<TeacherGroupsPage />} />
              <Route path="/teacher/journal"          element={<TeacherJournalPage />} />
              <Route path="/teacher/syllabus"         element={<SyllabusPage />} />
              <Route path="/teacher/homework"         element={<HomeworkPage />} />
              <Route path="/teacher/ratings"          element={<RatingsPage />} />
              <Route path="/teacher/exams"            element={<ExamsPage />} />
              <Route path="/teacher/results"          element={<ResultsPage />} />
              <Route path="/teacher/quizzes"          element={<TeacherQuizListPage />} />
              <Route path="/teacher/quizzes/new"      element={<TeacherQuizBuilderPage />} />
              <Route path="/teacher/quizzes/:id"      element={<TeacherQuizDetailPage />} />
              <Route path="/teacher/reports"          element={<TeacherReportsPage />} />
              <Route path="/teacher/library"          element={<LibraryPage />} />
              <Route path="/teacher/announcements"    element={<AnnouncementsPage />} />
              <Route path="/teacher/profile"          element={<TeacherProfilePage />} />
              <Route path="/teacher/profile/:teacherId" element={<TeacherProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                CURATOR  /curator/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["curator", "super_admin"]}><SmartLayout role="curator" /></ProtectedRoute>}>
              <Route path="/curator"                  element={<CuratorDashboardPage />} />
              <Route path="/curator/students"         element={<CuratorStudentsPage />} />
              <Route path="/curator/attendance"       element={<CuratorAttendancePage />} />
              <Route path="/curator/performance"      element={<CuratorRatingsPage />} />
              <Route path="/curator/schedule"         element={<CuratorSchedulePage />} />
              <Route path="/curator/homework"         element={<CuratorHomeworkPage />} />
              <Route path="/curator/journal"          element={<CuratorJournalPage />} />
              <Route path="/curator/profile"          element={<SmartProfileRouter />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                STUDENT  /student/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["student"]}><SmartLayout role="student" /></ProtectedRoute>}>
              <Route path="/student"                      element={<Dashboard />} />
              <Route path="/student/courses"              element={<MyCoursesPage />} />
              <Route path="/student/courses/:id"          element={<CourseDetailPage />} />
              <Route path="/student/schedule"             element={<SchedulePage />} />
              <Route path="/student/journal"              element={<JournalPage />} />
              <Route path="/student/homework"             element={<HomeworkPage />} />
              <Route path="/student/exams"                element={<StudentExamsPage />} />
              <Route path="/student/results"              element={<StudentResultsPage />} />
              <Route path="/student/ratings"              element={<StudentRatingsPage />} />
              <Route path="/student/quizzes"              element={<StudentQuizListPage />} />
              <Route path="/student/quizzes/:id/play"     element={<StudentQuizPlayPage />} />
              <Route path="/student/transcript"           element={<TranscriptPage />} />
              <Route path="/student/contracts"            element={<ContractsPage />} />
              <Route path="/student/library"              element={<LibraryPage />} />
              <Route path="/student/dormitory"            element={<DormitoryPage />} />
              <Route path="/student/forum"                element={<StudentForumPage />} />
              <Route path="/student/badges"               element={<StudentBadgesPage />} />
              <Route path="/student/announcements"        element={<AnnouncementsPage />} />
              <Route path="/student/notifications"        element={<NotificationsPage />} />
              <Route path="/student/profile"              element={<StudentProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                PARENT  /parent/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["parent", "super_admin"]}><SmartLayout role="parent" /></ProtectedRoute>}>
              <Route path="/parent"                   element={<ParentPortalPage />} />
              <Route path="/parent/children"          element={<ParentChildrenPage />} />
              <Route path="/parent/performance"       element={<ParentPerformancePage />} />
              <Route path="/parent/attendance"        element={<ParentAttendancePage />} />
              <Route path="/parent/schedule"          element={<ParentSchedulePage />} />
              <Route path="/parent/contracts"         element={<ParentContractsPage />} />
              <Route path="/parent/transcript"        element={<TranscriptPage />} />
              <Route path="/parent/announcements"     element={<AnnouncementsPage />} />
              <Route path="/parent/notifications"     element={<NotificationsPage />} />
              <Route path="/parent/profile"           element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                REGISTRAR  /registrar/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["registrar", "super_admin"]}><SmartLayout role="registrar" /></ProtectedRoute>}>
              <Route path="/registrar"                element={<RegistrarPage />} />
              <Route path="/registrar/admission"      element={<RegistrarAdmissionPage />} />
              <Route path="/registrar/students"       element={<StudentsPage />} />
              <Route path="/registrar/orders"         element={<RegistrarOrdersPage />} />
              <Route path="/registrar/archives"       element={<RegistrarArchivesPage />} />
              <Route path="/registrar/transcripts"    element={<TranscriptPage />} />
              <Route path="/registrar/contracts"      element={<ContractsPage />} />
              <Route path="/registrar/groups"         element={<GroupsPage />} />
              <Route path="/registrar/faculties"      element={<FacultiesPage />} />
              <Route path="/registrar/announcements"  element={<AnnouncementsPage />} />
              <Route path="/registrar/notifications"  element={<NotificationsPage />} />
              <Route path="/registrar/ai-assistant"   element={<AIAssistantPage />} />
              <Route path="/registrar/profile"        element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                LIBRARIAN  /librarian/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["librarian", "super_admin"]}><SmartLayout role="librarian" /></ProtectedRoute>}>
              <Route path="/librarian"                element={<LibrarianDashboard />} />
              <Route path="/librarian/catalog"        element={<LibraryPage />} />
              <Route path="/librarian/books"          element={<LibrarianBooksPage />} />
              <Route path="/librarian/ai-chat"        element={<LibraryAIChatPage />} />
              <Route path="/librarian/submissions"    element={<LibrarianSubmissionsPage />} />
              <Route path="/librarian/loans"          element={<LibrarianLoansPage />} />
              <Route path="/librarian/readers"        element={<LibrarianReadersPage />} />
              <Route path="/librarian/reports"        element={<LibrarianReportsPage />} />
              <Route path="/librarian/announcements"  element={<AnnouncementsPage />} />
              <Route path="/librarian/notifications"  element={<NotificationsPage />} />
              <Route path="/librarian/profile"        element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                DORMITORY MANAGER  /dormitory-manager/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["dormitory_manager", "super_admin"]}><SmartLayout role="dormitory_manager" /></ProtectedRoute>}>
              <Route path="/dormitory-manager"                    element={<DormitoryManagerDashboard />} />
              <Route path="/dormitory-manager/buildings"          element={<DormitoryBuildingsPage />} />
              <Route path="/dormitory-manager/rooms"              element={<DormitoryRoomsPage />} />
              <Route path="/dormitory-manager/residents"          element={<DormitoryResidentsPage />} />
              <Route path="/dormitory-manager/applications"       element={<DormitoryApplicationsPage />} />
              <Route path="/dormitory-manager/waiting-list"       element={<DormitoryWaitingListPage />} />
              <Route path="/dormitory-manager/payments"           element={<DormitoryPaymentsPage />} />
              <Route path="/dormitory-manager/announcements"      element={<AnnouncementsPage />} />
              <Route path="/dormitory-manager/notifications"      element={<NotificationsPage />} />
              <Route path="/dormitory-manager/profile"            element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                EXAM MANAGER  /exam-manager/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["exam_manager", "super_admin"]}><SmartLayout role="exam_manager" /></ProtectedRoute>}>
              <Route path="/exam-manager"                 element={<ExamManagerDashboard />} />
              <Route path="/exam-manager/sessions"        element={<ExamSessionsPage />} />
              <Route path="/exam-manager/schedule"        element={<SchedulePage />} />
              <Route path="/exam-manager/results"         element={<ResultsPage />} />
              <Route path="/exam-manager/eligibility"     element={<ExamEligibilityPage />} />
              <Route path="/exam-manager/oral-entry"      element={<ExamOralEntryPage />} />
              <Route path="/exam-manager/retakes"         element={<ExamRetakesPage />} />
              <Route path="/exam-manager/exports"         element={<ExamExportsPage />} />
              <Route path="/exam-manager/proctors"        element={<RolePlaceholderPage title="Прокторҳо" />} />
              <Route path="/exam-manager/halls"           element={<ClassroomsPage />} />
              <Route path="/exam-manager/reports"         element={<ExamExportsPage />} />
              <Route path="/exam-manager/announcements"   element={<AnnouncementsPage />} />
              <Route path="/exam-manager/notifications"   element={<NotificationsPage />} />
              <Route path="/exam-manager/profile"         element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                TEST CENTER ADMIN  /test-center/*
            ══════════════════════════════════════════════════════════════ */}
            <Route element={<ProtectedRoute roles={["test_center_admin", "super_admin"]}><SmartLayout role="test_center_admin" /></ProtectedRoute>}>
              <Route path="/test-center"                  element={<TestCenterDashboard />} />
              <Route path="/test-center/quizzes"          element={<TeacherQuizListPage />} />
              <Route path="/test-center/ai-builder"       element={<TeacherQuizBuilderPage />} />
              <Route path="/test-center/sessions"         element={<TestCenterSessionsPage />} />
              <Route path="/test-center/students"         element={<TestCenterStudentsPage />} />
              <Route path="/test-center/analytics"        element={<TestCenterAnalyticsPage />} />
              <Route path="/test-center/announcements"    element={<AnnouncementsPage />} />
              <Route path="/test-center/notifications"    element={<NotificationsPage />} />
              <Route path="/test-center/profile"          element={<ProfilePage />} />
            </Route>

            {/* ══════════════════════════════════════════════════════════════
                Shared admin routes (legacy access for non-super-admin roles)
                These render without a shell wrapper — roles access them
                through their own workspace nav instead.
            ══════════════════════════════════════════════════════════════ */}
            <Route path="/admin/faculties"      element={<ProtectedRoute roles={["super_admin", "rector"]}><FacultiesPage /></ProtectedRoute>} />
            <Route path="/admin/departments"    element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "head_of_department"]}><DepartmentsPage /></ProtectedRoute>} />
            <Route path="/admin/groups"         element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}><GroupsPage /></ProtectedRoute>} />
            <Route path="/admin/classrooms"     element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}><ClassroomsPage /></ProtectedRoute>} />
            <Route path="/admin/calendar"       element={<ProtectedRoute roles={["super_admin", "rector"]}><AcademicCalendarPage /></ProtectedRoute>} />
            <Route path="/admin/subjects"       element={<ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "head_of_department"]}><SubjectsPage /></ProtectedRoute>} />
            <Route path="/admin/curriculum"     element={<ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "vice_dean"]}><CurriculumPlansPage /></ProtectedRoute>} />
            <Route path="/admin/users"          element={<ProtectedRoute roles={["super_admin"]}><UsersPage /></ProtectedRoute>} />
            <Route path="/admin/roles"          element={<ProtectedRoute roles={["super_admin"]}><RolesPage /></ProtectedRoute>} />
            <Route path="/admin/audit-logs"     element={<ProtectedRoute roles={["super_admin"]}><AuditLogsPage /></ProtectedRoute>} />
            <Route path="/admin/settings"       element={<ProtectedRoute roles={["super_admin"]}><SettingsPage /></ProtectedRoute>} />
            <Route path="/admin/approval-inbox" element={<ProtectedRoute roles={["super_admin", "dean", "vice_dean"]}><ApprovalInboxPage /></ProtectedRoute>} />
            <Route path="/admin/import-export"  element={<ProtectedRoute roles={["super_admin"]}><ImportExportPage /></ProtectedRoute>} />
            <Route path="/admin/ai-settings"    element={<ProtectedRoute roles={["super_admin"]}><AISettingsPage /></ProtectedRoute>} />

            {/* ── Shared student profile (dean/vice_dean/curator/registrar) ── */}
            <Route path="/shared/students/:studentId" element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "curator", "registrar", "head_of_department"]}><StudentProfilePage /></ProtectedRoute>} />

            {/* ── 404 ────────────────────────────────────────────────────── */}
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
