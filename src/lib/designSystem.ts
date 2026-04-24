/**
 * DESIGN SYSTEM IMPLEMENTATION GUIDE
 * 
 * This file documents the standardized design patterns for the SMART UMS application
 * based on the teacher dashboard mockups provided by the user.
 * 
 * === KEY COMPONENTS ===
 * 1. DashboardShell - Main container with numbered sections
 * 2. StatusBadge - Color-coded status indicators
 * 3. Section numbering - Blue numbered boxes (1-12+)
 * 4. Stats Grid - 4-column KPI cards
 * 5. Data Tables - With inline actions
 * 6. Cards - White with subtle shadow and border
 */

// ===== SPACING SCALE =====
const SPACING = {
  xs: "0.375rem", // 6px
  sm: "0.75rem",  // 12px
  md: "1.5rem",   // 24px
  lg: "2rem",     // 32px
  xl: "3rem",     // 48px
};

// ===== COLOR SCHEME =====
const COLORS = {
  // Statuses
  draft: "bg-gray-100 text-gray-800",
  submitted: "border border-yellow-300 text-yellow-700 bg-yellow-50",
  approved: "bg-green-600 text-white",
  rejected: "bg-red-600 text-white",
  pending: "border border-orange-300 text-orange-700 bg-orange-50",
  
  // Badges
  primary: "bg-blue-600 text-white",
  secondary: "bg-gray-100 text-gray-700",
  success: "bg-emerald-600 text-white",
  warning: "bg-amber-600 text-white",
  error: "bg-red-600 text-white",
  
  // Borders
  border: "border border-gray-200",
  divider: "border-t border-gray-200",
};

// ===== TYPOGRAPHY =====
const TYPOGRAPHY = {
  h1: "text-3xl font-bold tracking-tight",
  h2: "text-2xl font-bold",
  h3: "text-lg font-bold",
  label: "text-sm font-medium text-gray-700",
  body: "text-sm text-gray-600",
  caption: "text-xs text-gray-500",
};

// ===== COMPONENTS USAGE =====

/*
Example: DashboardShell for any role dashboard

<DashboardShell
  title="Лавҳаи декан"
  subtitle="Идораи факултет"
  stats={[
    { icon: <Users />, title: "Донишҷӯён", value: 245 },
    { icon: <BookOpen />, title: "Фанҳо", value: 48 },
  ]}
  sections={[
    {
      id: 1,
      title: "Шартномаҳо",
      children: <ContractTable />,
      action: <Button>Нав</Button>
    },
    {
      id: 2,
      title: "Рейтингҳо",
      children: <RatingsTable />,
    }
  ]}
/>
*/

/*
Example: StatusBadge for any status

<StatusBadge status="approved" />
<StatusBadge status="rejected" label="Манъ" />
<StatusBadge status="submitted" />
*/

/*
Example: Section with numbered card

<Card className="overflow-hidden">
  <CardHeader className="bg-muted/40">
    <div className="flex gap-3">
      <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-600 text-white font-bold">
        1
      </div>
      <div>
        <CardTitle>Section Title</CardTitle>
        <p className="text-sm text-muted-foreground">Description</p>
      </div>
    </div>
  </CardHeader>
  <CardContent className="pt-6">
    Content goes here
  </CardContent>
</Card>
*/

export const DesignSystemDocumentation = {};
