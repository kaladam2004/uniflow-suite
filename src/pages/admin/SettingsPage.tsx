import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings, Save, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useState, useEffect } from "react";

const SETTING_LABELS: Record<string, { label: string; description: string; type: "text" | "number" | "boolean" }> = {
  university_name:             { label: "Номи донишгоҳ",               description: "Ном дар ҳамаи чопҳо ва транскриптҳо",                     type: "text" },
  rector_approval_required:    { label: "Тасдиқи ректор лозим аст",    description: "Буйруқҳо пеш аз иҷро тасдиқи ректорро мехоҳанд",           type: "boolean" },
  exam_block_unverified_contract: { label: "Имтиҳон бе шартнома манъ", description: "Донишҷӯ бе шартномаи тасдиқшуда ба имтиҳон иҷозат надорад", type: "boolean" },
  nb_threshold_pct:            { label: "Остонаи НБ (%)",              description: "Ҳозирии камтар аз ин фоиз → НБ",                          type: "number" },
};

export default function SettingsPage() {
  const qc = useQueryClient();
  const [values, setValues] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ["system-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("system_settings").select("*").order("key");
      return data ?? [];
    },
  });

  useEffect(() => {
    const init: Record<string, string> = {};
    (settings as any[]).forEach(s => { init[s.key] = s.value ?? ""; });
    setValues(init);
    setDirty(new Set());
  }, [settings]);

  const saveSetting = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { error } = await supabase.from("system_settings").update({ value }).eq("key", key);
      if (error) throw error;
    },
    onSuccess: (_, { key }) => {
      qc.invalidateQueries({ queryKey: ["system-settings"] });
      setDirty(prev => { const s = new Set(prev); s.delete(key); return s; });
      toast.success("Захира шуд");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const saveAll = async () => {
    for (const key of Array.from(dirty)) {
      await saveSetting.mutateAsync({ key, value: values[key] });
    }
  };

  const allSettings = (settings as any[]);
  const knownKeys = Object.keys(SETTING_LABELS);
  const unknownSettings = allSettings.filter(s => !knownKeys.includes(s.key));

  return (
    <div className="p-6 space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Танзимоти система</h1>
        </div>
        {dirty.size > 0 && (
          <Button onClick={saveAll} disabled={saveSetting.isPending}>
            <Save className="h-4 w-4 mr-1" />Ҳамаро захира ({dirty.size})
          </Button>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Боркунӣ…</p>
      ) : (
        <div className="space-y-4">
          {knownKeys.map(key => {
            const meta = SETTING_LABELS[key];
            const val = values[key] ?? "";
            const isDirty = dirty.has(key);

            return (
              <Card key={key} className={isDirty ? "border-primary/50" : ""}>
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Label className="text-sm font-semibold">{meta.label}</Label>
                        {isDirty && <Badge variant="outline" className="text-xs text-primary border-primary">тағйир ёфт</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{meta.description}</p>
                    </div>
                  </div>

                  {meta.type === "boolean" ? (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          const newVal = val === "true" ? "false" : "true";
                          setValues(p => ({ ...p, [key]: newVal }));
                          setDirty(p => new Set(p).add(key));
                        }}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${val === "true" ? "bg-primary" : "bg-muted-foreground/30"}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${val === "true" ? "translate-x-6" : "translate-x-1"}`} />
                      </button>
                      <span className="text-sm">{val === "true" ? "Фаъол" : "Ғайрифаъол"}</span>
                      {isDirty && (
                        <Button size="sm" className="ml-auto" onClick={() => saveSetting.mutate({ key, value: val })}>
                          <Save className="h-3.5 w-3.5 mr-1" />Захира
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        type={meta.type}
                        value={val}
                        onChange={e => {
                          setValues(p => ({ ...p, [key]: e.target.value }));
                          setDirty(p => new Set(p).add(key));
                        }}
                        className="flex-1"
                      />
                      {isDirty && (
                        <Button size="sm" onClick={() => saveSetting.mutate({ key, value: val })} disabled={saveSetting.isPending}>
                          <Save className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {unknownSettings.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Дигар танзимот</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {unknownSettings.map((s: any) => (
                  <div key={s.key} className="flex items-center gap-3">
                    <Label className="w-48 text-xs font-mono shrink-0">{s.key}</Label>
                    <Input
                      value={values[s.key] ?? ""}
                      onChange={e => {
                        setValues(p => ({ ...p, [s.key]: e.target.value }));
                        setDirty(p => new Set(p).add(s.key));
                      }}
                      className="flex-1 text-sm"
                    />
                    {dirty.has(s.key) && (
                      <Button size="sm" onClick={() => saveSetting.mutate({ key: s.key, value: values[s.key] })}>
                        <Save className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
