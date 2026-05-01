import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Search, Users, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumEmpty } from "@/components/premium/PremiumStates";
import { supabase } from "@/integrations/supabase/client";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

// Zod Schema
const groupSchema = z.object({
  faculty_id: z.string().min(1, "Факултетро интихоб кунед"),
  code: z.string().min(1, "Код ҳатмӣ аст").max(20, "Рамз хеле дароз аст"),
  name: z.string().min(2, "Ном ҳатмӣ аст"),
  course: z.number().min(1).max(6),
  enrollment_year: z.number().min(2000).max(new Date().getFullYear() + 1),
  is_active: z.boolean().default(true),
});

type GroupFormValues = z.infer<typeof groupSchema>;

interface Group {
  id: string;
  code: string;
  name: string;
  faculty_id: string;
  course: number;
  enrollment_year: number | null;
  is_active: boolean;
}

interface Faculty {
  id: string;
  name_tg: string;
  name_ru: string;
}

export default function GroupsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<Group[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Group | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      faculty_id: "",
      code: "",
      name: "",
      course: 1,
      enrollment_year: new Date().getFullYear(),
      is_active: true,
    },
  });

  const load = async () => {
    setLoading(true);
    const [gRes, fRes] = await Promise.all([
      supabase.from("groups").select("*").is("deleted_at", null).order("code"),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
    ]);

    if (gRes.error) {
      toast.error(gRes.error.message);
    } else {
      setItems((gRes.data ?? []) as Group[]);
    }

    if (fRes.error) {
      toast.error(fRes.error.message);
    } else {
      setFaculties((fRes.data ?? []) as Faculty[]);
    }
    
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.reset({
      faculty_id: faculties.length > 0 ? faculties[0].id : "",
      code: "",
      name: "",
      course: 1,
      enrollment_year: new Date().getFullYear(),
      is_active: true,
    });
    setOpen(true);
  };

  const openEdit = (g: Group) => {
    setEditing(g);
    form.reset({
      faculty_id: g.faculty_id,
      code: g.code,
      name: g.name,
      course: g.course,
      enrollment_year: g.enrollment_year ?? new Date().getFullYear(),
      is_active: g.is_active,
    });
    setOpen(true);
  };

  const onSubmit = async (values: GroupFormValues) => {
    setIsSubmitting(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("groups")
          .update(values)
          .eq("id", editing.id);
        if (error) throw error;
        toast.success("Тағирот бомуваффақият захира шуд!");
      } else {
        const { error } = await supabase.from("groups").insert(values as any);
        if (error) throw error;
        toast.success("Гурӯҳи нав бомуваффақият эҷод шуд!");
      }
      setOpen(false);
      void load();
    } catch (error: any) {
      toast.error(error.message || "Хатогӣ ҳангоми нигоҳдорӣ");
    } finally {
      setIsSubmitting(false);
    }
  };

  const remove = async (g: Group) => {
    if (!(await confirmDialog(`${t("common.delete")} "${g.name}"?`))) return;
    try {
      const { error } = await supabase
        .from("groups")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", g.id);
      if (error) throw error;
      toast.success("Гурӯҳ нест карда шуд");
      void load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const getFacultyName = (id: string) => {
    const f = faculties.find((x) => x.id === id);
    if (!f) return "—";
    return i18n.language === "ru" ? f.name_ru : f.name_tg;
  };

  const filtered = items.filter((g) =>
    [g.code, g.name].some((x) => x.toLowerCase().includes(search.toLowerCase())),
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="smart-page-h1 flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            {t("nav.groups") || "Гурӯҳҳо"}
          </h1>
          <p className="smart-page-subtitle">
            Идоракунии рӯйхати гурӯҳҳои таълимии донишгоҳ
          </p>
        </div>
        <Button onClick={openCreate} className="premium-btn-primary">
          <Plus className="h-4 w-4 mr-2" />
          {t("common.create") || "Эҷод кардан"}
        </Button>
      </div>

      <PremiumCard className="p-0">
        <div className="p-4 sm:p-6 border-b border-border/50 bg-muted/20">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("common.search") || "Ҷустуҷӯ..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10 bg-background"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="smart-table">
            <thead>
              <tr>
                <th>Код</th>
                <th>Ном</th>
                <th>Факултет</th>
                <th>{t("students.course") || "Курс"}</th>
                <th>{t("students.admissionYear") || "Соли қабул"}</th>
                <th>{t("common.status") || "Ҳолат"}</th>
                <th className="text-right">{t("common.actions") || "Амалҳо"}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td><Skeleton className="h-5 w-24" /></td>
                    <td><Skeleton className="h-5 w-32" /></td>
                    <td><Skeleton className="h-5 w-8" /></td>
                    <td><Skeleton className="h-5 w-12" /></td>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-0">
                    <PremiumEmpty
                      icon={<Users className="h-7 w-7" />}
                      title="Гурӯҳҳо ёфт нашуданд"
                      subtitle={search ? "Ҷустуҷӯро тағйир диҳед" : "Гурӯҳи нав эҷод кунед"}
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.id} className="group">
                    <td className="font-mono text-xs">{g.code}</td>
                    <td className="font-medium text-[14px] text-foreground">{g.name}</td>
                    <td className="text-[13.5px] text-muted-foreground">
                      {getFacultyName(g.faculty_id)}
                    </td>
                    <td>{g.course}</td>
                    <td>{g.enrollment_year ?? "—"}</td>
                    <td>
                      {g.is_active ? (
                        <Badge className="smart-badge smart-badge--success">Фаъол</Badge>
                      ) : (
                        <Badge className="smart-badge smart-badge--neutral">Бойгонӣ</Badge>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(g)} className="h-8 w-8 hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => remove(g)} className="h-8 w-8 hover:text-destructive hover:bg-destructive/10">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PremiumCard>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Таҳрири гурӯҳ" : "Эҷоди гурӯҳи нав"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="faculty_id"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2">
                      <FormLabel>Факултет <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Интихоб кунед..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {faculties.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {i18n.language === "ru" ? f.name_ru : f.name_tg}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Код <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Масалан: G-101" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ном <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input placeholder="Номи гурӯҳ..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="course"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Курс <span className="text-destructive">*</span></FormLabel>
                      <Select onValueChange={(val) => field.onChange(Number(val))} value={String(field.value)}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Интихоб кунед..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[1, 2, 3, 4, 5, 6].map((c) => (
                            <SelectItem key={c} value={String(c)}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="enrollment_year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Соли қабул <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          {...field} 
                          onChange={(e) => field.onChange(Number(e.target.value))}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="sm:col-span-2 flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm bg-muted/20">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Ҳолати гурӯҳ</FormLabel>
                        <div className="text-[13px] text-muted-foreground">
                          {field.value ? "Гурӯҳ фаъол аст" : "Гурӯҳ ба бойгонӣ рафтааст"}
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter className="pt-4">
                <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                  Бекор кардан
                </Button>
                <Button type="submit" className="premium-btn-primary" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editing ? "Захира кардан" : "Эҷод кардан"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
