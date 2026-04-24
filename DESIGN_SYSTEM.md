# SMART UMS Design System Implementation Guide

## Overview
This guide explains how to apply the new professional dashboard design across all pages of the Smart UMS application based on your mockups.

## Core Components

### 1. DashboardShell
The main container for any role dashboard.

```tsx
import { DashboardShell, DashboardStat, DashboardSection } from "@/components/dashboard/DashboardShell";

<DashboardShell
  title="Лавҳаи декан"
  subtitle="Идоранаи факултет"
  stats={[
    { icon: <Users className="h-6 w-6" />, title: "Донишҷӯён", value: 245 },
    { icon: <BookOpen className="h-6 w-6" />, title: "Фанҳо", value: 48 },
  ]}
  sections={[
    {
      id: 1,
      title: "Шартномаҳо",
      description: "Рӯйхати шартномаҳо",
      children: <ContractTable />,
      action: <Button>Нав</Button>
    },
  ]}
/>
```

### 2. StatusBadge
Color-coded status indicators.

```tsx
import { StatusBadge } from "@/components/dashboard/StatusBadge";

<StatusBadge status="approved" />  // Таӣ зелови
<StatusBadge status="rejected" />  // Сурх зелови
<StatusBadge status="submitted" /> // Желтав зелови
<StatusBadge status="draft" />     // Серай зелови
```

## Design Patterns

### Dashboard Stats Grid
- 4-column layout on desktop, responsive on mobile
- Blue numbered badge (1-4) on left side
- Icon on right (opacity-20)
- Hover effect: shadow increase

### Section Cards
- Number badge in header (1, 2, 3, etc.)
- Title and optional description
- Optional action button (top right)
- White background with subtle border
- Numbered consecutively across page

### Color Scheme

**Statuses:**
- Draft: Gray (bg-gray-100)
- Submitted: Yellow (border-yellow-300)
- Approved: Green (bg-green-600)
- Rejected: Red (bg-red-600)

**Sections:**
- Numbered boxes: Blue (bg-blue-600)
- Headers: Light gray (bg-muted/40)
- Text: Dark gray or muted

### Spacing
- Between sections: 24px (gap-6)
- Card padding: 16px (p-4 or p-6)
- Header padding: 16px bottom
- Section numbering: 8px spacing inside box

## Implementation Checklist

### Step 1: Update Dashboard Pages
- [ ] TeacherDashboard ✅
- [ ] DeanDashboard ✅
- [ ] ViceDeanDashboard
- [ ] HeadOfDepartmentDashboard
- [ ] StudentDashboard
- [ ] ParentDashboard
- [ ] RectorDashboard
- [ ] AcademicCouncilDashboard
- [ ] RegistrarDashboard
- [ ] LibrarianDashboard
- [ ] DormitoryManagerDashboard
- [ ] ExamManagerDashboard
- [ ] TestCenterAdminDashboard
- [ ] TestCenterDashboard

### Step 2: Update List/Table Pages
- [ ] SyllabusPage - Use 1-6 sections
- [ ] JournalPage - Use 1-4 sections
- [ ] RatingsPage
- [ ] ExamsPage
- [ ] ContractsPage
- [ ] StudentsPage
- [ ] TeachersPage
- [ ] etc.

### Step 3: Apply StatusBadge Globally
Replace all manual badge styling with `<StatusBadge status="..." />`

### Step 4: Standardize Forms
- Use consistent Card layout for forms
- Add section numbering for multi-step forms
- Use StatusBadge for form status

## Template: Converting a Dashboard

### Before
```tsx
import { RoleDashboard } from "@/components/dashboard/RoleDashboard";

export default function MyRoleDashboard() {
  return (
    <RoleDashboard
      title="My Dashboard"
      stats={dashboardStats}
      quickActions={quickActions}
    />
  );
}
```

### After
```tsx
import { DashboardShell, DashboardStat, DashboardSection } from "@/components/dashboard/DashboardShell";

export default function MyRoleDashboard() {
  const stats: DashboardStat[] = [
    { icon: <Users />, title: "Users", value: 100 },
  ];

  const sections: DashboardSection[] = [
    {
      id: 1,
      title: "Users",
      description: "Manage users",
      children: <UserTable />,
      action: <Button>Add</Button>
    },
    {
      id: 2,
      title: "Roles",
      description: "Manage roles",
      children: <RoleTable />,
    }
  ];

  return (
    <DashboardShell
      title="Dashboard Title"
      subtitle="Dashboard Subtitle"
      stats={stats}
      sections={sections}
    />
  );
}
```

## Template: Converting a Table Page

### Pattern for SyllabusPage with Sections
```tsx
<DashboardShell
  title="Силлабусҳо"
  sections={[
    {
      id: 1,
      title: "Менаи ишаррасозӣ",
      children: <SyllabusForm />,
    },
    {
      id: 2,
      title: "Силлабусҳои ман",
      children: <MySyllabusTable />,
    },
    {
      id: 3,
      title: "Барои тасдиқ",
      children: <PendingSyllabusTable />,
    },
    {
      id: 4,
      title: "Тасдиқшудаҳо",
      children: <ApprovedSyllabusTable />,
    },
  ]}
/>
```

## Typography

### Headings
- **h1**: `text-3xl font-bold tracking-tight` - Page title
- **h2**: `text-2xl font-bold` - Section title (with number)
- **h3**: `text-lg font-bold` - Subsection
- **Label**: `text-sm font-medium text-gray-700` - Form labels
- **Body**: `text-sm text-gray-600` - Descriptions
- **Caption**: `text-xs text-gray-500` - Metadata

## Icons

All section icons should be imported from lucide-react:
```tsx
import {
  Users,
  BookOpen,
  FileText,
  Calendar,
  CheckCircle,
  AlertCircle,
  Plus,
  ArrowRight,
  // etc.
} from "lucide-react";
```

## Key Files

- `/src/components/dashboard/DashboardShell.tsx` - Main shell component
- `/src/components/dashboard/StatusBadge.tsx` - Status indicators
- `/src/lib/designSystem.ts` - Design documentation
- `/src/pages/TeacherDashboard.tsx` - Example implementation
- `/src/pages/DeanDashboard.tsx` - Example implementation

## Next Steps

1. Apply this design to remaining dashboard pages
2. Update all table/list pages to use section numbering
3. Replace all manual StatusBadge styling
4. Ensure consistent spacing and sizing
5. Test responsive behavior on mobile

## Questions?

Refer to the example implementations in TeacherDashboard and DeanDashboard.
