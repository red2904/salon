import { useState } from "react";
import { MasterCardSkeleton } from "@/components/Skeletons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Edit, Calendar, UserPlus, Trash2, ToggleLeft, ToggleRight } from "lucide-react";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";

const Masters = () => {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedMaster, setSelectedMaster] = useState<any>(null);
  const [form, setForm] = useState({
    email: "", password: "", first_name: "", last_name: "", patronymic: "", specialty: "", phone: "",
  });
  const [editForm, setEditForm] = useState({ name: "", specialty: "" });

  const { data: mastersData = [], isLoading } = useQuery({
    queryKey: ["admin-masters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("masters").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const createMasterMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("create-master", { body: form });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success("Мастер создан!");
      setCreateOpen(false);
      setForm({ email: "", password: "", first_name: "", last_name: "", patronymic: "", specialty: "", phone: "" });
      queryClient.invalidateQueries({ queryKey: ["admin-masters"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const updateMasterMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("masters").update({ name: editForm.name, specialty: editForm.specialty }).eq("id", selectedMaster.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Мастер обновлён!");
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-masters"] });
    },
    onError: () => toast.error("Ошибка обновления"),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (master: any) => {
      const { error } = await supabase.from("masters").update({ is_active: !master.is_active }).eq("id", master.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-masters"] });
      toast.success("Статус обновлён");
    },
    onError: () => toast.error("Ошибка"),
  });

  const deleteMasterMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("masters").update({ is_active: false }).eq("id", selectedMaster.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Мастер деактивирован");
      setDeleteOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-masters"] });
    },
    onError: () => toast.error("Ошибка"),
  });

  const colors = ["from-orange-400 to-rose-400", "from-amber-400 to-orange-400", "from-rose-400 to-pink-400", "from-yellow-400 to-amber-400"];

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Мастера</h1>
            <p className="font-body text-sm text-muted-foreground mt-1">Команда салона</p>
          </div>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button variant="gradient" size="sm" className="w-full sm:w-auto"><UserPlus className="h-4 w-4 mr-2" />Добавить мастера</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md mx-4 sm:mx-auto max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle className="font-heading">Создать аккаунт мастера</DialogTitle></DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); createMasterMutation.mutate(); }} className="space-y-4 mt-2">
                <div className="space-y-2">
                  <Label className="font-ui text-sm">Фамилия *</Label>
                  <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label className="font-ui text-sm">Имя *</Label>
                    <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-ui text-sm">Отчество</Label>
                    <Input value={form.patronymic} onChange={(e) => setForm({ ...form, patronymic: e.target.value })} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="font-ui text-sm">Специализация *</Label>
                  <Input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="Стилист-парикмахер" required />
                </div>
                <div className="space-y-2">
                  <Label className="font-ui text-sm">Телефон</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+7..." />
                </div>
                <div className="space-y-2">
                  <Label className="font-ui text-sm">Email *</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="space-y-2">
                  <Label className="font-ui text-sm">Пароль *</Label>
                  <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} minLength={6} required />
                </div>
                <Button type="submit" variant="gradient" className="w-full" disabled={createMasterMutation.isPending}>
                  {createMasterMutation.isPending ? "Создаём..." : "Создать мастера"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <MasterCardSkeleton count={4} />
        ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-6">
          {mastersData.map((m: any, i: number) => (
            <Card key={m.id} className={`overflow-hidden shadow-card hover:shadow-elevated transition-shadow group ${!m.is_active ? "opacity-60" : ""}`}>
              <div className={`h-20 sm:h-24 bg-gradient-to-r ${colors[i % colors.length]} flex items-center justify-center`}>
                <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-white/20 backdrop-blur flex items-center justify-center">
                  <span className="font-heading text-xl sm:text-2xl font-bold text-white">{m.name?.charAt(0)}</span>
                </div>
              </div>
              <div className="p-4 sm:p-5 text-center">
                <h3 className="font-heading text-sm sm:text-base font-semibold">{m.name}</h3>
                <p className="font-ui text-xs text-muted-foreground mt-1">{m.specialty}</p>
                {!m.is_active && <span className="font-ui text-[11px] text-destructive mt-1 block">Неактивен</span>}
                <div className="flex gap-2 mt-3 sm:mt-4">
                  <Button
                    variant="outline" size="sm" className="flex-1 text-xs"
                    onClick={() => { setSelectedMaster(m); setEditForm({ name: m.name, specialty: m.specialty }); setEditOpen(true); }}
                  >
                    <Edit className="h-3.5 w-3.5 mr-1" />Ред.
                  </Button>
                  <Button variant="ghost" size="sm" className="text-xs" onClick={() => toggleActiveMutation.mutate(m)}>
                    {m.is_active ? <ToggleRight className="h-4 w-4 text-success" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                  </Button>
                  <Button
                    variant="ghost" size="sm" className="text-xs text-destructive hover:text-destructive"
                    onClick={() => { setSelectedMaster(m); setDeleteOpen(true); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
        )}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md mx-4 sm:mx-auto">
          <DialogHeader><DialogTitle className="font-heading">Редактировать мастера</DialogTitle></DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); updateMasterMutation.mutate(); }} className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label className="font-ui text-sm">Имя</Label>
              <Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label className="font-ui text-sm">Специализация</Label>
              <Input value={editForm.specialty} onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })} required />
            </div>
            <Button type="submit" variant="gradient" className="w-full" disabled={updateMasterMutation.isPending}>
              {updateMasterMutation.isPending ? "Сохраняем..." : "Сохранить"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm mx-4 sm:mx-auto">
          <DialogHeader><DialogTitle className="font-heading">Деактивировать мастера?</DialogTitle></DialogHeader>
          <p className="font-body text-sm text-muted-foreground">
            Мастер <strong>{selectedMaster?.name}</strong> будет деактивирован и не будет отображаться в списке для записи.
          </p>
          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Отмена</Button>
            <Button variant="destructive" onClick={() => deleteMasterMutation.mutate()} disabled={deleteMasterMutation.isPending}>
              {deleteMasterMutation.isPending ? "..." : "Деактивировать"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default Masters;
