import { lazy } from "react";
import { Route } from "react-router-dom";

const TeacherDashboardPage = lazy(() => import("../pages/TeacherDashboard"));
const MyCoursesPage = lazy(() => import("../pages/MyCoursesPage"));
const CourseDetailPage = lazy(() => import("../pages/CourseDetailPage"));
const SchedulePage = lazy(() => import("../pages/SchedulePage"));
const JournalPage = lazy(() => import("../pages/JournalPage"));
const HomeworkPage = lazy(() => import("../pages/HomeworkPage"));
const SyllabusPage = lazy(() => import("../pages/SyllabusPage"));
const ExamsPage = lazy(() => import("../pages/ExamsPage"));
const ResultsPage = lazy(() => import("../pages/ResultsPage"));
const RatingsPage = lazy(() => import("../pages/RatingsPage"));
const AnnouncementsPage = lazy(() => import("../pages/AnnouncementsPage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));

export const TeacherRoutes = (
  <>
    <Route path="/teacher"              element={<TeacherDashboardPage />} />
    <Route path="/teacher/courses"      element={<MyCoursesPage />} />
    <Route path="/teacher/courses/:id"  element={<CourseDetailPage />} />
    <Route path="/teacher/schedule"     element={<SchedulePage />} />
    <Route path="/teacher/journal"      element={<JournalPage />} />
    <Route path="/teacher/homework"     element={<HomeworkPage />} />
    <Route path="/teacher/syllabus"     element={<SyllabusPage />} />
    <Route path="/teacher/exams"        element={<ExamsPage />} />
    <Route path="/teacher/results"      element={<ResultsPage />} />
    <Route path="/teacher/ratings"      element={<RatingsPage />} />
    <Route path="/teacher/announcements" element={<AnnouncementsPage />} />
    <Route path="/teacher/profile"      element={<ProfilePage />} />
  </>
);
