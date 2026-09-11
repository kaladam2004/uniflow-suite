import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { Route, Navigate } from "react-router-dom";

// Parent
const ParentDashboard = lazy(() => import("../pages/ParentDashboard"));
const ParentChildrenPage = lazy(() => import("../pages/parent/ParentChildrenPage"));
const ParentAttendancePage = lazy(() => import("../pages/parent/ParentAttendancePage"));
const ParentPerformancePage = lazy(() => import("../pages/parent/ParentPerformancePage"));
const ParentSchedulePage = lazy(() => import("../pages/parent/ParentSchedulePage"));
const ParentContractsPage = lazy(() => import("../pages/parent/ParentContractsPage"));
const ParentContractDetailPage = lazy(() => import("../pages/dean/DeanContractDetailPage"));
const ParentAnnouncementsPage = lazy(() => import("../pages/parent/ParentAnnouncementsPage"));
const DormitoryAnnouncementsPage = lazy(() => import("../pages/dormitory/DormitoryAnnouncementsPage"));

// Rector
const RectorStrategicReportsPage = lazy(() => import("../pages/rector/RectorStrategicReportsPage"));
const RectorDashboard = lazy(() => import("../pages/rector/RectorDashboard"));
const RectorFacultiesPage = lazy(() => import("../pages/rector/RectorFacultiesPage"));
const RectorFacultyDetailPage = lazy(() => import("../pages/rector/RectorFacultyDetailPage"));
const RectorDepartmentDetailPage = lazy(() => import("../pages/rector/RectorDepartmentDetailPage"));
const RectorGroupDetailPage = lazy(() => import("../pages/rector/RectorGroupDetailPage"));
const RectorPerformancePage = lazy(() => import("../pages/rector/RectorPerformancePage"));
const RectorStaffPage = lazy(() => import("../pages/rector/RectorStaffPage"));
const RectorResultsPage = lazy(() => import("../pages/rector/RectorResultsPage"));
const RectorOrderViewerPage = lazy(() => import("../pages/rector/orders/RectorOrderViewerPage"));
const RectorDocumentCenterPage = lazy(() => import("../pages/rector/documents/RectorDocumentCenterPage"));
const DocumentViewerPage = lazy(() => import("../pages/rector/documents/DocumentViewerPage"));
const RectorContractsPage = lazy(() => import("../pages/rector/RectorContractsPage"));
const RectorCurriculumPage = lazy(() => import("../pages/rector/RectorCurriculumPage"));

const RectorSettingsPage = lazy(() => import("../pages/rector/RectorSettingsPage"));
const RectorDepartmentsPage = lazy(() => import("../pages/admin/DepartmentsPage"));
const RectorGroupsPage = lazy(() => import("../pages/admin/GroupsPage"));
const RectorUsersPage = lazy(() => import("../pages/admin/UsersPage"));
const CurriculumPlansPage = lazy(() => import("../pages/admin/CurriculumPlansPage"));
const AcademicCalendarPage = lazy(() => import("../pages/admin/AcademicCalendarPage"));
const ExamsPage = lazy(() => import("../pages/ExamsPage"));
const AnnouncementsPage = lazy(() => import("../pages/AnnouncementsPage"));
const TranscriptPage = lazy(() => import("../pages/TranscriptPage"));
const RectorRatingMonitoringPage = lazy(() => import("../pages/rector/ratingMonitoring/RectorRatingMonitoringPage"));
const RectorAnnouncementsPage = lazy(() => import("../pages/rector/RectorAnnouncementsPage"));
const RectorTranscriptListPage = lazy(() => import("../pages/rector/transcript/RectorTranscriptListPage"));
const RectorTranscriptDetailPage = lazy(() => import("../pages/rector/transcript/RectorTranscriptDetailPage"));
const RectorTranscriptComparePage = lazy(() => import("../pages/rector/transcript/RectorTranscriptComparePage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const TeacherProfilePage = lazy(() => import("../pages/TeacherProfilePage"));
const StudentProfilePage = lazy(() => import("../pages/StudentProfilePage"));
const RectorAuditoriumsPage = lazy(() => import("../pages/rector/facilities/RectorAuditoriumsPage"));
const RectorDormitoryPage = lazy(() => import("../pages/rector/dormitory/RectorDormitoryPage"));
const RectorLibraryPage = lazy(() => import("../pages/rector/library/RectorLibraryPage"));
const RectorComplaintsPage = lazy(() => import("../pages/rector/complaints/RectorComplaintsPage"));
const RectorAcademicExportPage = lazy(() => import("../pages/rector/RectorAcademicExportPage"));

// Academic Council
const AcademicCouncilDashboard = lazy(() => import("../pages/AcademicCouncilDashboard"));
const AcademicCouncilSubjectsPage = lazy(() => import("../pages/academic-council/AcademicCouncilSubjectsPage"));
const AcademicCouncilSchedulePage = lazy(() => import("../pages/academic-council/AcademicCouncilSchedulePage"));
const AcademicCouncilSyllabiPage = lazy(() => import("../pages/academic-council/AcademicCouncilSyllabiPage"));
const AcademicCouncilExamsPage = lazy(() => import("../pages/academic-council/AcademicCouncilExamsPage"));
const AcademicCouncilAnnouncementsPage = lazy(() => import("../pages/academic-council/AcademicCouncilAnnouncementsPage"));
const ResultsPage = lazy(() => import("../pages/ResultsPage"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage"));

// HoD
const HeadOfDepartmentPage = lazy(() => import("../pages/HeadOfDepartmentPage"));
const HodTeachersPage = lazy(() => import("../pages/head-of-department/HodTeachersPage"));
const HodLoadsPage = lazy(() => import("../pages/head-of-department/HodLoadsPage"));
const HodSyllabiPage = lazy(() => import("../pages/head-of-department/HodSyllabiPage"));
const SyllabusPage = lazy(() => import("../pages/SyllabusPage"));
const HodSubjectsPage = lazy(() => import("../pages/head-of-department/HodSubjectsPage"));
const HodPerformancePage = lazy(() => import("../pages/head-of-department/HodPerformancePage"));
const HodCurriculumPage = lazy(() => import("../pages/head-of-department/HodCurriculumPage"));

const HodGroupsPage = lazy(() => import("../pages/admin/GroupsPage"));
const HodGroupDetailPage = lazy(() => import("../pages/admin/GroupDetailPage"));
const HodStudentsPage = lazy(() => import("../pages/admin/StudentsPage"));

const HodExamsPage = lazy(() => import("../pages/head-of-department/HodExamsPage"));
const HodSchedulePage = lazy(() => import("../pages/head-of-department/HodSchedulePage"));
const HodJournalsPage = lazy(() => import("../pages/head-of-department/HodJournalsPage"));
const HodReportsPage = lazy(() => import("../pages/head-of-department/HodReportsPage"));
const HodAnnouncementsPage = lazy(() => import("../pages/head-of-department/HodAnnouncementsPage"));

// Curator
const CuratorDashboardPage = lazy(() => import("../pages/CuratorDashboardPage"));
const CuratorStudentsPage = lazy(() => import("../pages/curator/CuratorStudentsPage"));
const CuratorAttendancePage = lazy(() => import("../pages/curator/CuratorAttendancePage"));
const CuratorSchedulePage = lazy(() => import("../pages/curator/CuratorSchedulePage"));
const CuratorJournalPage = lazy(() => import("../pages/curator/CuratorJournalPage"));
const CuratorHomeworkPage = lazy(() => import("../pages/curator/CuratorHomeworkPage"));
const CuratorRatingsPage = lazy(() => import("../pages/curator/CuratorRatingsPage"));
const CuratorAnnouncementsPage = lazy(() => import("../pages/curator/CuratorAnnouncementsPage"));
const SmartProfileRouter = lazy(() => import("../pages/_shared/SmartProfileRouter"));

// Registrar
const RegistrarPage = lazy(() => import("../pages/RegistrarPage"));
const RegistrarAdmissionPage = lazy(() => import("../pages/registrar/RegistrarAdmissionPage"));
const RegistrarApplicantsPage = lazy(() => import("../pages/registrar/RegistrarApplicantsPage"));
const RegistrarOrdersPage = lazy(() => import("../pages/registrar/RegistrarOrdersPage"));
const RegistrarArchivesPage = lazy(() => import("../pages/registrar/RegistrarArchivesPage"));
const RegistrarGroupDetailPage = lazy(() => import("../pages/registrar/RegistrarGroupDetailPage"));
const RegistrarAnnouncementsPage = lazy(() => import("../pages/registrar/RegistrarAnnouncementsPage"));

const RegistrarSchedulePage = lazy(() => import("../pages/admin/AcademicCalendarPage"));
const RegistrarCurriculumPage = lazy(() => import("../pages/admin/CurriculumPlansPage"));

const RegistrarFacultiesPage = lazy(() => import("../pages/registrar/RegistrarFacultiesPage"));
const RegistrarFacultyDetailPage = lazy(() => import("../pages/registrar/RegistrarFacultyDetailPage"));
const RegistrarDepartmentDetailPage = lazy(() => import("../pages/registrar/RegistrarDepartmentDetailPage"));
const StudentsPage = lazy(() => import("../pages/admin/StudentsPage"));
const GroupsPage = lazy(() => import("../pages/admin/GroupsPage"));
const ContractsPage = lazy(() => import("../pages/ContractsPage"));

// Librarian
const LibrarianDashboard = lazy(() => import("../pages/LibrarianDashboard"));
const LibrarianSubmissionsPage = lazy(() => import("../pages/librarian/LibrarianSubmissionsPage"));
const LibrarianLoansPage = lazy(() => import("../pages/librarian/LibrarianLoansPage"));
const LibrarianReadersPage = lazy(() => import("../pages/librarian/LibrarianReadersPage"));
const LibrarianReportsPage = lazy(() => import("../pages/librarian/LibrarianReportsPage"));
const LibrarianBooksPage = lazy(() => import("../pages/librarian/LibrarianBooksPage"));
const LibrarianAnnouncementsPage = lazy(() => import("../pages/librarian/LibrarianAnnouncementsPage"));
const LibraryPage = lazy(() => import("../pages/LibraryPage"));

// Dormitory
const DormitoryManagerDashboard = lazy(() => import("../pages/DormitoryManagerDashboard"));
const DormitoryBuildingsPage = lazy(() => import("../pages/dormitory/DormitoryBuildingsPage"));
const DormitoryRoomsPage = lazy(() => import("../pages/dormitory/DormitoryRoomsPage"));
const DormitoryResidentsPage = lazy(() => import("../pages/dormitory/DormitoryResidentsPage"));
const DormitoryApplicationsPage = lazy(() => import("../pages/dormitory/DormitoryApplicationsPage"));
const DormitoryWaitingListPage = lazy(() => import("../pages/dormitory/DormitoryWaitingListPage"));
const DormitoryPaymentsPage = lazy(() => import("../pages/dormitory/DormitoryPaymentsPage"));

const DormitoryResidentDetailPage = lazy(() => import("../pages/dormitory/DormitoryResidentDetailPage"));

// Exam Manager
const ExamManagerDashboard = lazy(() => import("../pages/ExamManagerDashboard"));
const ExamSessionsPage = lazy(() => import("../pages/exam-manager/ExamSessionsPage"));
const ExamSessionDetailPage = lazy(() => import("../pages/exam-manager/ExamSessionDetailPage"));
const ExamSchedulePage = lazy(() => import("../pages/exam-manager/ExamSchedulePage"));
const ExamEligibilityPage = lazy(() => import("../pages/exam-manager/ExamEligibilityPage"));
const ExamRetakesPage = lazy(() => import("../pages/exam-manager/ExamRetakesPage"));
const ExamExportsPage = lazy(() => import("../pages/exam-manager/ExamExportsPage"));
const ExamArchivePage = lazy(() => import("../pages/exam-manager/ExamArchivePage"));
const ClassroomsPage = lazy(() => import("../pages/admin/ClassroomsPage"));
const ExamProctorsPage = lazy(() => import("../pages/exam-manager/ExamProctorsPage"));
const ExamManagerAnnouncementsPage = lazy(() => import("../pages/exam-manager/ExamManagerAnnouncementsPage"));

// Test Center
const TestCenterDashboard = lazy(() => import("../pages/TestCenterDashboard"));
const TestCenterSessionsPage = lazy(() => import("../pages/test-center/TestCenterSessionsPage"));
const TestCenterStudentsPage = lazy(() => import("../pages/test-center/TestCenterStudentsPage"));
const TestCenterAnalyticsPage = lazy(() => import("../pages/test-center/TestCenterAnalyticsPage"));
const TestCenterAnnouncementsPage = lazy(() => import("../pages/test-center/TestCenterAnnouncementsPage"));
const TeacherQuizListPage = lazy(() => import("../pages/teacher/TeacherQuizListPage"));
const TeacherQuizBuilderPage = lazy(() => import("../pages/teacher/TeacherQuizBuilderPage"));
const TeacherQuizDetailPage = lazy(() => import("../pages/teacher/TeacherQuizDetailPage"));

export const RectorRoutes = (
  <>
    <Route path="/rector"                     element={<RectorDashboard />} />
    <Route path="/rector/faculties"           element={<RectorFacultiesPage />} />
    <Route path="/rector/faculties/:id"       element={<RectorFacultyDetailPage />} />
    <Route path="/rector/performance"         element={<RectorPerformancePage />} />
    <Route path="/rector/staff"               element={<RectorStaffPage />} />
    <Route path="/rector/orders"              element={<RectorDocumentCenterPage />} />
    <Route path="/rector/orders/:orderId"     element={<RectorOrderViewerPage />} />
    <Route path="/rector/documents/:type/:id" element={<DocumentViewerPage />} />

    <Route path="/rector/curriculum"          element={<RectorCurriculumPage />} />
    <Route path="/rector/syllabus"            element={<SyllabusPage />} />
    <Route path="/rector/calendar"            element={<AcademicCalendarPage />} />
    <Route path="/rector/exams"               element={<ExamsPage />} />
    <Route path="/rector/results"             element={<RectorResultsPage />} />
    <Route path="/rector/announcements"        element={<RectorAnnouncementsPage />} />
    <Route path="/rector/transcript"          element={<RectorTranscriptListPage />} />
    <Route path="/rector/transcript/compare"  element={<RectorTranscriptComparePage />} />
    <Route path="/rector/transcript/:studentId" element={<RectorTranscriptDetailPage />} />
    <Route path="/rector/contracts"           element={<RectorContractsPage />} />
    <Route path="/rector/strategic-reports"   element={<RectorStrategicReportsPage />} />
    <Route path="/rector/auditoriums"         element={<RectorAuditoriumsPage />} />
    <Route path="/rector/dormitory"           element={<RectorDormitoryPage />} />
    <Route path="/rector/library"             element={<RectorLibraryPage />} />
    <Route path="/rector/complaints"          element={<RectorComplaintsPage />} />
    <Route path="/rector/settings"            element={<RectorSettingsPage />} />
    <Route path="/rector/export"              element={<RectorAcademicExportPage />} />
    <Route path="/rector/departments"         element={<RectorDepartmentsPage />} />
    <Route path="/rector/departments/:id"     element={<RectorDepartmentDetailPage />} />
    <Route path="/rector/groups"              element={<RectorGroupsPage />} />
    <Route path="/rector/groups/:id"          element={<RectorGroupDetailPage />} />
    <Route path="/rector/students"            element={<StudentsPage />} />
    <Route path="/rector/users"               element={<RectorUsersPage />} />
    <Route path="/rector/rating-periods"      element={<RectorRatingMonitoringPage />} />
    <Route path="/rector/profile"             element={<ProfilePage />} />
    <Route path="/rector/staff/:teacherId"    element={<TeacherProfilePage />} />
    <Route path="/rector/students/:studentId" element={<StudentProfilePage />} />
  </>
);

export const SharedProfileRoutes = (
  <>
    {/* Shared Profile Routes (Available in all layouts) */}
    <Route path="/shared/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/shared/students/:studentId" element={<StudentProfilePage />} />
  </>
);

export const AcademicCouncilRoutes = (
  <>
    <Route path="/academic-council"                   element={<AcademicCouncilDashboard />} />
    <Route path="/academic-council/curriculum"        element={<CurriculumPlansPage />} />
    <Route path="/academic-council/syllabi"           element={<AcademicCouncilSyllabiPage />} />
    <Route path="/academic-council/subjects"          element={<AcademicCouncilSubjectsPage />} />
    <Route path="/academic-council/exams"             element={<AcademicCouncilExamsPage />} />
    <Route path="/academic-council/results"           element={<ResultsPage />} />
    <Route path="/academic-council/calendar"          element={<AcademicCouncilSchedulePage />} />
    <Route path="/academic-council/announcements"     element={<AcademicCouncilAnnouncementsPage />} />
    <Route path="/academic-council/notifications"     element={<NotificationsPage />} />
    <Route path="/academic-council/profile"           element={<ProfilePage />} />
  </>
);

export const HodRoutes = (
  <>
    <Route path="/hod"                  element={<HeadOfDepartmentPage />} />
    <Route path="/hod/teachers"         element={<HodTeachersPage />} />
    <Route path="/hod/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/hod/loads"            element={<HodLoadsPage />} />
    <Route path="/hod/syllabi"          element={<HodSyllabiPage />} />
    <Route path="/hod/syllabi/:id"      element={<SyllabusPage />} />
    <Route path="/hod/groups"              element={<HodGroupsPage />} />
    <Route path="/hod/groups/:id"          element={<HodGroupDetailPage />} />
    <Route path="/hod/students"            element={<HodStudentsPage />} />

    <Route path="/hod/subjects"         element={<HodSubjectsPage />} />
    <Route path="/hod/curriculum"       element={<HodCurriculumPage />} />
    <Route path="/hod/performance"      element={<HodPerformancePage />} />
    <Route path="/hod/exams"            element={<HodExamsPage />} />
    <Route path="/hod/schedule"         element={<HodSchedulePage />} />
    <Route path="/hod/journals"         element={<HodJournalsPage />} />
    <Route path="/hod/reports"          element={<HodReportsPage />} />
    <Route path="/hod/announcements"    element={<HodAnnouncementsPage />} />
    <Route path="/hod/notifications"    element={<NotificationsPage />} />
    <Route path="/hod/profile"          element={<ProfilePage />} />
  </>
);

export const CuratorRoutes = (
  <>
    <Route path="/curator"                  element={<CuratorDashboardPage />} />
    <Route path="/curator/students"         element={<CuratorStudentsPage />} />
    <Route path="/curator/attendance"       element={<CuratorAttendancePage />} />
    <Route path="/curator/performance"      element={<CuratorRatingsPage />} />
    <Route path="/curator/schedule"         element={<CuratorSchedulePage />} />
    <Route path="/curator/homework"         element={<CuratorHomeworkPage />} />
    <Route path="/curator/journal"          element={<CuratorJournalPage />} />
    <Route path="/curator/announcements"    element={<CuratorAnnouncementsPage />} />
    <Route path="/curator/profile"          element={<SmartProfileRouter />} />
  </>
);

export const RegistrarRoutes = (
  <>
    <Route path="/registrar"                element={<RegistrarPage />} />
    <Route path="/registrar/applicants"     element={<RegistrarApplicantsPage />} />
    <Route path="/registrar/admission"      element={<RegistrarAdmissionPage />} />
    <Route path="/registrar/students"       element={<StudentsPage />} />
    <Route path="/registrar/orders"         element={<RegistrarOrdersPage />} />

    <Route path="/registrar/schedule"       element={<RegistrarSchedulePage />} />
    <Route path="/registrar/curriculum"     element={<RegistrarCurriculumPage />} />

    <Route path="/registrar/archives"       element={<RegistrarArchivesPage />} />
    <Route path="/registrar/transcripts"    element={<TranscriptPage />} />
    <Route path="/registrar/contracts"      element={<ContractsPage />} />
    <Route path="/registrar/groups"         element={<GroupsPage />} />
    <Route path="/registrar/groups/:id"     element={<RegistrarGroupDetailPage />} />
    <Route path="/registrar/faculties"      element={<RegistrarFacultiesPage />} />
    <Route path="/registrar/faculties/:id"  element={<RegistrarFacultyDetailPage />} />
    <Route path="/registrar/departments/:id" element={<RegistrarDepartmentDetailPage />} />
    <Route path="/registrar/announcements"  element={<RegistrarAnnouncementsPage />} />
    <Route path="/registrar/notifications"  element={<NotificationsPage />} />
    <Route path="/registrar/profile"        element={<ProfilePage />} />
    <Route path="/registrar/students/:studentId" element={<StudentProfilePage />} />
  </>
);

export const LibrarianRoutes = (
  <>
    <Route path="/librarian"                element={<LibrarianDashboard />} />
    <Route path="/librarian/catalog"        element={<LibraryPage />} />
    <Route path="/librarian/books"          element={<LibrarianBooksPage />} />
    <Route path="/librarian/submissions"    element={<LibrarianSubmissionsPage />} />
    <Route path="/librarian/loans"          element={<LibrarianLoansPage />} />
    <Route path="/librarian/readers"        element={<LibrarianReadersPage />} />
    <Route path="/librarian/reports"        element={<LibrarianReportsPage />} />
    <Route path="/librarian/announcements"  element={<LibrarianAnnouncementsPage />} />
    <Route path="/librarian/notifications"  element={<NotificationsPage />} />
    <Route path="/librarian/profile"        element={<ProfilePage />} />
  </>
);

export const DormitoryRoutes = (
  <>
    <Route path="/dormitory-manager"                    element={<DormitoryManagerDashboard />} />
    <Route path="/dormitory-manager/buildings"          element={<DormitoryBuildingsPage />} />
    <Route path="/dormitory-manager/rooms"              element={<DormitoryRoomsPage />} />
    <Route path="/dormitory-manager/residents"          element={<DormitoryResidentsPage />} />
    <Route path="/dormitory-manager/residents/:allocationId" element={<DormitoryResidentDetailPage />} />
    <Route path="/dormitory-manager/applications"       element={<DormitoryApplicationsPage />} />
    <Route path="/dormitory-manager/waiting-list"       element={<DormitoryWaitingListPage />} />
    <Route path="/dormitory-manager/payments"           element={<DormitoryPaymentsPage />} />
    <Route path="/dormitory-manager/announcements"      element={<DormitoryAnnouncementsPage />} />
    <Route path="/dormitory-manager/notifications"      element={<NotificationsPage />} />
    <Route path="/dormitory-manager/profile"            element={<ProfilePage />} />
  </>
);

export const ExamManagerRoutes = (
  <>
    <Route path="/exam-manager"                 element={<ExamManagerDashboard />} />
    <Route path="/exam-manager/sessions"        element={<ExamSessionsPage />} />
    <Route path="/exam-manager/sessions/:id"    element={<ExamSessionDetailPage />} />
    <Route path="/exam-manager/schedule"        element={<ExamSchedulePage />} />
    <Route path="/exam-manager/results"         element={<ResultsPage />} />
    <Route path="/exam-manager/eligibility"     element={<ExamEligibilityPage />} />
    <Route path="/exam-manager/oral-entry"      element={<Navigate to="/exam-manager/sessions" replace />} />
    <Route path="/exam-manager/retakes"         element={<ExamRetakesPage />} />
    <Route path="/exam-manager/exports"         element={<ExamExportsPage />} />
    <Route path="/exam-manager/proctors"        element={<ExamProctorsPage />} />
    <Route path="/exam-manager/halls"           element={<ClassroomsPage />} />
    <Route path="/exam-manager/reports"         element={<ExamExportsPage />} />
    <Route path="/exam-manager/archive"         element={<ExamArchivePage />} />
    <Route path="/exam-manager/announcements"   element={<ExamManagerAnnouncementsPage />} />
    <Route path="/exam-manager/notifications"   element={<NotificationsPage />} />
    <Route path="/exam-manager/profile"         element={<ProfilePage />} />
  </>
);

export const TestCenterRoutes = (
  <>
    <Route path="/test-center"                  element={<TestCenterDashboard />} />
    <Route path="/test-center/quizzes"          element={<TeacherQuizListPage />} />
    <Route path="/test-center/quizzes/:id"      element={<TeacherQuizDetailPage />} />
    <Route path="/test-center/quizzes/:id/edit" element={<TeacherQuizBuilderPage />} />
    <Route path="/test-center/ai-builder"       element={<TeacherQuizBuilderPage />} />
    <Route path="/test-center/sessions"         element={<TestCenterSessionsPage />} />
    <Route path="/test-center/students"         element={<TestCenterStudentsPage />} />
    <Route path="/test-center/analytics"        element={<TestCenterAnalyticsPage />} />
    <Route path="/test-center/announcements"    element={<TestCenterAnnouncementsPage />} />
    <Route path="/test-center/notifications"    element={<NotificationsPage />} />
    <Route path="/test-center/profile"          element={<ProfilePage />} />
  </>
);

export const ParentRoutes = (
  <>
    <Route path="/parent"                       element={<ParentDashboard />} />
    <Route path="/parent/children"              element={<ParentChildrenPage />} />
    <Route path="/parent/performance"           element={<ParentPerformancePage />} />
    <Route path="/parent/attendance"            element={<ParentAttendancePage />} />
    <Route path="/parent/schedule"              element={<ParentSchedulePage />} />
    <Route path="/parent/contracts"             element={<ParentContractsPage />} />
    <Route path="/parent/contracts/:id"         element={<ParentContractDetailPage />} />
    <Route path="/parent/transcript"            element={<TranscriptPage />} />
    <Route path="/parent/announcements"         element={<ParentAnnouncementsPage />} />
    <Route path="/parent/notifications"         element={<NotificationsPage />} />
    <Route path="/parent/profile"               element={<ProfilePage />} />
  </>
);
