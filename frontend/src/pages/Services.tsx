import { useState } from "react";
import { ServiceCardSkeleton } from "@/components/Skeletons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Edit, Trash2, Users, Search } from "lucide-react";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";

const Services = () => {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [form, setForm] = useState({ name: "", category: "", price: "" });
  const [search, setSearch] = useState("");

  const { data: services = [], isLoading } = useQuery({
    queryKey: ["admin-services"],
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").order("category").order("name");
      if (error) throw error;
      return data || [];
    },
  });

  const { data: masterCounts = {} } = useQuery({
    queryKey: ["service-master-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("master_services").select("service_id, masters(name)");
      if (error) throw error;
      const counts: Record<string, { count: number; names: string[] }> = {};
      (data || []).forEach((link: any) => {
        if (!counts[link.service_id]) counts[link.service_id] = { count: 0, names: [] };
        counts[link.service_id].count++;
        if (link.masters?.name) counts[link.service_id].names.push(link.masters.name);
      });
      return counts;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        price: parseInt(form.price, 10),
      };
      if (editingService) {
        const { error } = await supabase.from("services").update(payload).eq("id", editingService.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("services").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingService ? "Услуга обновлена" : "Услуга добавлена");
      closeDialog();
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Услуга удалена");
      queryClient.invalidateQueries({ queryKey: ["admin-services"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const openCreate = () => {
    setEditingService(null);
    setForm({ name: "", category: "", price: "" });
    setOpen(true);
  };

  const openEdit = (s: any) => {
    setEditingService(s);
    setForm({ name: s.name, category: s.category, price: String(s.price) });
    setOpen(true);
  };

  const closeDialog = () => {
    setOpen(false);
    setEditingService(null);
    setForm({ name: "", category: "", price: "" });
  };

  const filteredServices = services.filter((s: any) =>
    [s.name, s.category].join(" ").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout>
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Услуги</h1>
            <p className="font-body text-sm text-muted-foreground mt-1">Администратор создаёт только каталог услуг. Длительность настраивается у мастера.</p>
          </div>
          <Button variant="gradient" onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Добавить услугу</Button>
        </div>

        <Card className="p-4 shadow-card">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Поиск по названию или категории" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </Card>

        {isLoading ? (
          <ServiceCardSkeleton count={6} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredServices.map((s: any) => {
              const usage = masterCounts[s.id] || { count: 0, names: [] };
              return (
                <Card key={s.id} className="p-5 shadow-card space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-heading text-base font-semibold">{s.name}</h3>
                      <p className="font-ui text-xs text-muted-foreground mt-1">{s.category}</p>
                    </div>
                    <Badge variant="secondary">{s.price?.toLocaleString()} ₽</Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    <span>Назначено мастерам: {usage.count}</span>
                  </div>
                  {!!usage.names.length && <p className="font-ui text-xs text-muted-foreground">{usage.names.join(", ")}</p>}
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => openEdit(s)}><Edit className="h-4 w-4 mr-2" />Изменить</Button>
                    <Button variant="ghost" size="sm" className="text-destructive" onClick={() => deleteMutation.mutate(s.id)}><Trash2 className="h-4 w-4 mr-2" />Удалить</Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingService ? "Редактировать услугу" : "Новая услуга"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Название</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Категория</Label>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Цена</Label>
                <Input type="number" min={0} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
              <Button
                className="w-full"
                variant="gradient"
                disabled={!form.name || !form.category || !form.price}
                onClick={() => saveMutation.mutate()}
              >
                {editingService ? "Сохранить" : "Создать"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
};

export default Services;
