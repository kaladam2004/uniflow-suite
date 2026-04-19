import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Construction } from "lucide-react";

interface PlaceholderPageProps {
  titleKey: string;
}

export function PlaceholderPage({ titleKey }: PlaceholderPageProps) {
  const { t } = useTranslation();
  return (
    <div className="max-w-4xl">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-base">
            <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center text-muted-foreground">
              <Construction className="h-4 w-4" />
            </div>
            {t(titleKey)}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Ин модул дар марҳилаҳои оянда (Phase 1+) сохта мешавад. / Этот модуль будет реализован в следующих фазах.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
