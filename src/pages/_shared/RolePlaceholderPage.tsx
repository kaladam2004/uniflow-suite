import { Card, CardContent } from "@/components/ui/card";
import { Sparkles } from "lucide-react";

/** Generic placeholder for not-yet-built sub-pages within new role workspaces. */
export default function RolePlaceholderPage({ title, hint }: { title: string; hint?: string }) {
  return (
    <Card className="border-dashed">
      <CardContent className="py-12 text-center text-muted-foreground space-y-2">
        <Sparkles className="h-8 w-8 mx-auto opacity-40" />
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm">{hint ?? "Ин саҳифа дар марҳилаи навбатии рушд илова мешавад."}</p>
      </CardContent>
    </Card>
  );
}
