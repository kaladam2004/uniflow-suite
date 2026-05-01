import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, Trash2, Search, Library, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { PremiumCard } from "@/components/ui/PremiumCard";
import { Skeleton } from "@/components/ui/skeleton";
import { PremiumEmpty } from "@/components/premium/PremiumStates";
import { supabase } from "@/integrations/supabase/client";
import { confirmDialog } from "@/lib/confirmDialog";
import { toast } from "sonner";

// Zod Schema
const departmentSchema = z.object({
  faculty_id: z.string().min(1, "Факултетро интихоб кунед"),
  code: z.string().min(1, "Код ҳатмӣ аст").max(20, "Рамз хеле дароз аст"),
  name_tg: z.string().min(3, "Ном (Тоҷикӣ) ҳатмӣ аст"),
  name_ru: z.string().min(3, "Ном (Русӣ) ҳатмӣ аст"),
  description: z.string().optional(),
});

type DepartmentFormValues = z.infer<typeof departmentSchema>;

interface Department {
  id: string;
  code: string;
  name_tg: string;
  name_ru: string;
  description: string | null;
  faculty_id: string;
}

interface Faculty {
  id: string;
  name_tg: string;
  name_ru: string;
}

export default function DepartmentsPage() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<Department[]>([]);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentSchema),
    defaultValues: { faculty_id: "", code: "", name_tg: "", name_ru: "", description: "" },
  });

  const load = async () => {
    setLoading(true);
    const [dRes, fRes] = await Promise.all([
      supabase.from("departments").select("*").is("deleted_at", null).order("code"),
      supabase.from("faculties").select("id, name_tg, name_ru").is("deleted_at", null).order("name_tg"),
    ]);

    if (dRes.error) {
      toast.error(dRes.error.message);
    } else {
      setItems((dRes.data ?? []) as Department[]);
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
      name_tg: "",
      name_ru: "",
      description: "",
    });
    setOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    form.reset({
      faculty_id: d.faculty_id,
      code: d.code,
      name_tg: d.name_tg,
      name_ru: d.name_ru,
      description: d.description || "",
    });
    setOpen(true);
  };

  const onSubmit = async (values: DepartmentFormValues) => {
    setIsSubmitting(true);
    try {
      if (editing) {
        const { error } = await supabase
          .from("departments")
          .update(values)
          .eq("id", editing.id);
        if (error) throw error;
        toast.success("Тағирот бомуваффақият захира шуд!");
      } else {
        const { error } = await supabase.from("departments").insert(values as any);
        if (error) throw error;
        toast.success("Кафедраи нав бомуваффақият эҷод шуд!");
      }
      setOpen(false);
      void load();
    } catch (error: any) {
      toast.error(error.message || "Хатогӣ ҳангоми нигоҳдорӣ");
    } finally {
      setIsSubmitting(false);
    }
  };

  const remove = async (d: Department) => {
    if (!(await confirmDialog(`${t("common.delete")} "${d.name_tg}"?`))) return;
    try {
      const { error } = await supabase
        .from("departments")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", d.id);
      if (error) throw error;
      toast.success("Кафедра нест карда шуд");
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

  const filtered = items.filter((d) =>
    [d.code, d.name_tg, d.name_ru].some((x) =>
      x.toLowerCase().includes(search.toLowerCase()),
    ),
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="smart-page-h1 flex items-center gap-2">
            <Library className="h-6 w-6 text-primary" />
            {t("nav.departments") || "Кафедраҳо"}
          </h1>
          <p className="smart-page-subtitle">
            Идоракунии рӯйхати кафедраҳои донишгоҳ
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
                <th>Ном (ТҶ)</th>
                <th>Факултет</th>
                <th className="text-right">{t("common.actions") || "Амалҳо"}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}>
                    <td><Skeleton className="h-5 w-16" /></td>
                    <td><Skeleton className="h-5 w-48" /></td>
                    <td><Skeleton className="h-5 w-32" /></td>
                    <td className="text-right"><Skeleton className="h-8 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-0">
                    <PremiumEmpty
                      icon={<Library className="h-7 w-7" />}
                      title="Кафедраҳо ёфт нашуданд"
                      subtitle={search ? "Ҷустуҷӯро тағйир диҳед" : "Кафедраи нав эҷод кунед"}
                    />
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="group">
                    <td className="font-mono text-xs">{d.code}</td>
                    <td className="font-medium text-[14px] text-foreground">
                      {i18n.language === "ru" ? d.name_ru : d.name_tg}
                    </td>
                    <td className="text-[13.5px] text-muted-foreground">
                      {getFacultyName(d.faculty_id)}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(d)} className="h-8 w-8 hover:text-primary">
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => remove(d)} className="h-8 w-8 hover:text-destructive hover:bg-destructive/10">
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
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Таҳрири кафедра" : "Эҷоди кафедраи нав"}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
              <FormField
                control={form.control}
                name="faculty_id"
                render={({ field }) => (
                  <FormItem>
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
                      <Input placeholder="Масалан: SE" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name_tg"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ном (Тоҷикӣ) <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="Номи кафедра бо тоҷикӣ..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name_ru"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Название (Русский) <span className="text-destructive">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="Номи кафедра бо русӣ..." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Тавсиф / Описание (Ихтиёрӣ)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Маълумоти иловагӣ..." className="resize-none" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
