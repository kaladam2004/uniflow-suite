import { Card, CardContent } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function HodPlaceholderPage({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">{title}</h2>
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Construction className="h-10 w-10 text-muted-foreground" />
          <div>
            <p className="font-medium">Дар марҳилаи омодасозӣ</p>
            <p className="text-sm text-muted-foreground mt-1">Ин модул дар Phase-и оянда фаъол мегардад.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
