import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SmartLayout } from "@/components/smart/SmartLayout";
import { UnifiedAISystem } from "./components/ai/UnifiedAISystem";
import { LoadingScreen } from "./components/layout/LoadingScreen";

// ── Auth ──────────────────────────────────────────────────────────────────────
const Login = lazy(() => import("./pages/auth/Login"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const ChangePassword = lazy(() => import("./pages/auth/ChangePassword"));

// ── Shared module pages ───────────────────────────────────────────────────────
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const TeacherProfilePage = lazy(() => import("./pages/TeacherProfilePage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const AnnouncementsPage = lazy(() => import("./pages/AnnouncementsPage"));
const SchedulePage = lazy(() => import("./pages/SchedulePage"));
const JournalPage = lazy(() => import("./pages/JournalPage"));
const TeacherJournalPage = lazy(() => import("./pages/teacher/TeacherJournalPage"));
const RatingsPage = lazy(() => import("./pages/RatingsPage"));
const ExamsPage = lazy(() => import("./pages/ExamsPage"));
const ResultsPage = lazy(() => import("./pages/ResultsPage"));
const ContractsPage = lazy(() => import("./pages/ContractsPage"));
const LibraryPage = lazy(() => import("./pages/LibraryPage"));
const DormitoryPage = lazy(() => import("./pages/DormitoryPage"));
const HomeworkPage = lazy(() => import("./pages/HomeworkPage"));
const SyllabusPage = lazy(() => import("./pages/SyllabusPage"));
const TranscriptPage = lazy(() => import("./pages/TranscriptPage"));
const RatingPeriodsPage = lazy(() => import("./pages/RatingPeriodsPage"));
const BlockedStudentsPage = lazy(() => import("./pages/BlockedStudentsPage"));
const MyCoursesPage = lazy(() => import("./pages/MyCoursesPage"));
const CourseDetailPage = lazy(() => import("./pages/CourseDetailPage"));

// ── Admin / org pages ─────────────────────────────────────────────────────────
const FacultiesPage = lazy(() => import("./pages/admin/FacultiesPage"));
const DepartmentsPage = lazy(() => import("./pages/admin/DepartmentsPage"));
const GroupsPage = lazy(() => import("./pages/admin/GroupsPage"));
const ClassroomsPage = lazy(() => import("./pages/admin/ClassroomsPage"));
const AcademicCalendarPage = lazy(() => import("./pages/admin/AcademicCalendarPage"));
const StudentsPage = lazy(() => import("./pages/admin/StudentsPage"));
const UsersPage = lazy(() => import("./pages/admin/UsersPage"));
const SubjectsPage = lazy(() => import("./pages/admin/SubjectsPage"));
const CurriculumPlansPage = lazy(() => import("./pages/admin/CurriculumPlansPage"));
const AuditLogsPage = lazy(() => import("./pages/admin/AuditLogsPage"));
const RolesPage = lazy(() => import("./pages/admin/RolesPage"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage"));
const ApprovalInboxPage = lazy(() => import("./pages/admin/ApprovalInboxPage"));
const ImportExportPage = lazy(() => import("./pages/admin/ImportExportPage"));
const AISettingsPage = lazy(() => import("./pages/admin/AISettingsPage"));

// ── Super Admin ───────────────────────────────────────────────────────────────
const SuperAdminDashboard = lazy(() => import("./pages/super-admin/SuperAdminDashboard"));
const SystemBackupPage = lazy(() => import("./pages/super-admin/SystemBackupPage"));

// ── Rector ────────────────────────────────────────────────────────────────────
const RectorDashboard = lazy(() => import("./pages/rector/RectorDashboard"));
const RectorFacultiesPage = lazy(() => import("./pages/rector/RectorFacultiesPage"));
const RectorPerformancePage = lazy(() => import("./pages/rector/RectorPerformancePage"));
const RectorStaffPage = lazy(() => import("./pages/rector/RectorStaffPage"));
const RectorOrdersPage = lazy(() => import("./pages/rector/RectorOrdersPage"));
const RectorStrategicReportsPage = lazy(() => import("./pages/rector/RectorStrategicReportsPage"));

// ── Academic Council ──────────────────────────────────────────────────────────
const AcademicCouncilDashboard = lazy(() => import("./pages/AcademicCouncilDashboard"));

// ── Dean ──────────────────────────────────────────────────────────────────────
const DeanDashboardPage = lazy(() => import("./pages/dean/DeanDashboardPage"));
const DeanDepartmentsPage = lazy(() => import("./pages/dean/DeanDepartmentsPage"));
const DeanGroupsPage = lazy(() => import("./pages/dean/DeanGroupsPage"));
const DeanStudentsPage = lazy(() => import("./pages/dean/DeanStudentsPage"));
const DeanTeachersPage = lazy(() => import("./pages/dean/DeanTeachersPage"));
const DeanCurriculumPage = lazy(() => import("./pages/dean/DeanCurriculumPage"));
const DeanPerformancePage = lazy(() => import("./pages/dean/DeanPerformancePage"));
const DeanExamsPage = lazy(() => import("./pages/dean/DeanExamsPage"));
const DeanApprovalsPage = lazy(() => import("./pages/dean/DeanApprovalsPage"));
const DeanContractsPage = lazy(() => import("./pages/dean/DeanContractsPage"));
const DeanAnnouncementsPage = lazy(() => import("./pages/dean/DeanAnnouncementsPage"));
const DeanReportsPage = lazy(() => import("./pages/dean/DeanReportsPage"));
const DeanOrdersPage = lazy(() => import("./pages/dean/DeanOrdersPage"));

// ── Vice Dean ─────────────────────────────────────────────────────────────────
const ViceDeanDashboardPage = lazy(() => import("./pages/vice-dean/ViceDeanDashboardPage"));
const ViceDeanApprovalsPage = lazy(() => import("./pages/vice-dean/ViceDeanApprovalsPage"));
const ViceDeanContractsPage = lazy(() => import("./pages/vice-dean/ViceDeanContractsPage"));
const ViceDeanAttendancePage = lazy(() => import("./pages/vice-dean/ViceDeanAttendancePage"));
const ViceDeanGroupsPage = lazy(() => import("./pages/vice-dean/ViceDeanGroupsPage"));
const ViceDeanStudentsPage = lazy(() => import("./pages/vice-dean/ViceDeanStudentsPage"));
const ViceDeanAtRiskPage = lazy(() => import("./pages/vice-dean/ViceDeanAtRiskPage"));
const ViceDeanPerformancePage = lazy(() => import("./pages/vice-dean/ViceDeanPerformancePage"));
const ViceDeanCurriculumPage = lazy(() => import("./pages/vice-dean/ViceDeanCurriculumPage"));
const ViceDeanAnnouncementsPage = lazy(() => import("./pages/vice-dean/ViceDeanAnnouncementsPage"));
const ViceDeanReportsPage = lazy(() => import("./pages/vice-dean/ViceDeanReportsPage"));
const ViceDeanApprovalHistoryPage = lazy(() => import("./pages/vice-dean/ViceDeanApprovalHistoryPage"));
const ViceDeanAISchedulePage = lazy(() => import("./pages/vice-dean/ViceDeanAISchedulePage"));
const ViceDeanSchedulePage = lazy(() => import("./pages/vice-dean/ViceDeanSchedulePage"));

// ── Head of Department ────────────────────────────────────────────────────────
const HeadOfDepartmentPage = lazy(() => import("./pages/HeadOfDepartmentPage"));
const HodTeachersPage = lazy(() => import("./pages/head-of-department/HodTeachersPage"));
const HodLoadsPage = lazy(() => import("./pages/head-of-department/HodLoadsPage"));
const HodSyllabiPage = lazy(() => import("./pages/head-of-department/HodSyllabiPage"));
const HodSubjectsPage = lazy(() => import("./pages/head-of-department/HodSubjectsPage"));
const HodPerformancePage = lazy(() => import("./pages/head-of-department/HodPerformancePage"));
const HodPlaceholderPage = lazy(() => import("./pages/head-of-department/HodPlaceholderPage"));
const HodCurriculumPage = lazy(() => import("./pages/head-of-department/HodCurriculumPage"));
const HodExamsPage = lazy(() => import("./pages/head-of-department/HodExamsPage"));
const HodSchedulePage = lazy(() => import("./pages/head-of-department/HodSchedulePage"));
const HodJournalsPage = lazy(() => import("./pages/head-of-department/HodJournalsPage"));
const HodReportsPage = lazy(() => import("./pages/head-of-department/HodReportsPage"));
const HodAIAssistantPage = lazy(() => import("./pages/head-of-department/HodAIAssistantPage"));

// ── Teacher ───────────────────────────────────────────────────────────────────
const TeacherDashboard = lazy(() => import("./pages/TeacherDashboard"));
const TeacherGroupsPage = lazy(() => import("./pages/teacher/TeacherGroupsPage"));
const TeacherSchedulePage = lazy(() => import("./pages/teacher/TeacherSchedulePage"));
const TeacherReportsPage = lazy(() => import("./pages/teacher/TeacherReportsPage"));
const TeacherQuizListPage = lazy(() => import("./pages/teacher/TeacherQuizListPage"));
const TeacherQuizBuilderPage = lazy(() => import("./pages/teacher/TeacherQuizBuilderPage"));
const TeacherQuizDetailPage = lazy(() => import("./pages/teacher/TeacherQuizDetailPage"));

// ── Curator ───────────────────────────────────────────────────────────────────
const CuratorDashboardPage = lazy(() => import("./pages/CuratorDashboardPage"));
const CuratorStudentsPage = lazy(() => import("./pages/curator/CuratorStudentsPage"));
const CuratorAttendancePage = lazy(() => import("./pages/curator/CuratorAttendancePage"));
const CuratorSchedulePage = lazy(() => import("./pages/curator/CuratorSchedulePage"));
const CuratorJournalPage = lazy(() => import("./pages/curator/CuratorJournalPage"));
const CuratorHomeworkPage = lazy(() => import("./pages/curator/CuratorHomeworkPage"));
const CuratorRatingsPage = lazy(() => import("./pages/curator/CuratorRatingsPage"));

// ── Student ───────────────────────────────────────────────────────────────────
const StudentDashboardPage = lazy(() => import("./pages/student/StudentDashboardPage"));
const StudentProfilePage = lazy(() => import("./pages/StudentProfilePage"));
const StudentExamsPage = lazy(() => import("./pages/student/StudentExamsPage"));
const StudentResultsPage = lazy(() => import("./pages/student/StudentResultsPage"));
const StudentRatingsPage = lazy(() => import("./pages/student/StudentRatingsPage"));
const StudentQuizListPage = lazy(() => import("./pages/student/StudentQuizListPage"));
const StudentQuizPlayPage = lazy(() => import("./pages/student/StudentQuizPlayPage"));
const StudentForumPage = lazy(() => import("./pages/student/StudentForumPage"));
const StudentBadgesPage = lazy(() => import("./pages/student/StudentBadgesPage"));

// ── Parent ────────────────────────────────────────────────────────────────────
const ParentPortalPage = lazy(() => import("./pages/ParentPortalPage"));
const ParentChildrenPage = lazy(() => import("./pages/parent/ParentChildrenPage"));
const ParentPerformancePage = lazy(() => import("./pages/parent/ParentPerformancePage"));
const ParentAttendancePage = lazy(() => import("./pages/parent/ParentAttendancePage"));
const ParentSchedulePage = lazy(() => import("./pages/parent/ParentSchedulePage"));
const ParentContractsPage = lazy(() => import("./pages/parent/ParentContractsPage"));

// ── Registrar ─────────────────────────────────────────────────────────────────
const RegistrarPage = lazy(() => import("./pages/RegistrarPage"));
const RegistrarAdmissionPage = lazy(() => import("./pages/registrar/RegistrarAdmissionPage"));
const RegistrarOrdersPage = lazy(() => import("./pages/registrar/RegistrarOrdersPage"));
const RegistrarArchivesPage = lazy(() => import("./pages/registrar/RegistrarArchivesPage"));

// ── Librarian ─────────────────────────────────────────────────────────────────
const LibrarianDashboard = lazy(() => import("./pages/LibrarianDashboard"));
const LibrarianSubmissionsPage = lazy(() => import("./pages/librarian/LibrarianSubmissionsPage"));
const LibrarianLoansPage = lazy(() => import("./pages/librarian/LibrarianLoansPage"));
const LibrarianReadersPage = lazy(() => import("./pages/librarian/LibrarianReadersPage"));
const LibrarianReportsPage = lazy(() => import("./pages/librarian/LibrarianReportsPage"));
const LibrarianBooksPage = lazy(() => import("./pages/librarian/LibrarianBooksPage"));
const LibraryAIChatPage = lazy(() => import("./pages/library/LibraryAIChatPage"));

// ── Dormitory Manager ─────────────────────────────────────────────────────────
const DormitoryManagerDashboard = lazy(() => import("./pages/DormitoryManagerDashboard"));
const DormitoryBuildingsPage = lazy(() => import("./pages/dormitory/DormitoryBuildingsPage"));
const DormitoryRoomsPage = lazy(() => import("./pages/dormitory/DormitoryRoomsPage"));
const DormitoryResidentsPage = lazy(() => import("./pages/dormitory/DormitoryResidentsPage"));
const DormitoryApplicationsPage = lazy(() => import("./pages/dormitory/DormitoryApplicationsPage"));
const DormitoryPaymentsPage = lazy(() => import("./pages/dormitory/DormitoryPaymentsPage"));

// ── Exam Manager ──────────────────────────────────────────────────────────────
const ExamManagerDashboard = lazy(() => import("./pages/ExamManagerDashboard"));
const ExamSessionsPage = lazy(() => import("./pages/exam-manager/ExamSessionsPage"));
const ExamEligibilityPage = lazy(() => import("./pages/exam-manager/ExamEligibilityPage"));
const ExamOralEntryPage = lazy(() => import("./pages/exam-manager/ExamOralEntryPage"));
const ExamRetakesPage = lazy(() => import("./pages/exam-manager/ExamRetakesPage"));
const ExamExportsPage = lazy(() => import("./pages/exam-manager/ExamExportsPage"));

// ── Test Center ───────────────────────────────────────────────────────────────
const TestCenterDashboard = lazy(() => import("./pages/TestCenterDashboard"));
const TestCenterSessionsPage = lazy(() => import("./pages/test-center/TestCenterSessionsPage"));
const TestCenterStudentsPage = lazy(() => import("./pages/test-center/TestCenterStudentsPage"));
const TestCenterAnalyticsPage = lazy(() => import("./pages/test-center/TestCenterAnalyticsPage"));

// ── Other ─────────────────────────────────────────────────────────────────────
const RolePlaceholderPage = lazy(() => import("./pages/_shared/RolePlaceholderPage"));
const AIAssistantPage = lazy(() => import("./pages/_shared/AIAssistantPage"));
const SmartProfileRouter = lazy(() => import("./pages/_shared/SmartProfileRouter"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <TooltipProvider>
          <Suspense fallback={<LoadingScreen />}>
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
              <Route path="/hod/curriculum"       element={<HodCurriculumPage />} />
              <Route path="/hod/performance"      element={<HodPerformancePage />} />
              <Route path="/hod/exams"            element={<HodExamsPage />} />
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
              <Route path="/student"                      element={<StudentDashboardPage />} />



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
          </Suspense>
          <UnifiedAISystem />
          <Toaster />
          <Sonner position="top-right" />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
