import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, Scissors, UserCheck, Users, Shield, Link } from "lucide-react";
import { useSalonSettings } from "@/hooks/useSalonSettings";
import { backend } from "@/lib/api";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";

const settingSections = [
  { title: "Управление услугами", desc: "Категории, цены, продолжительность", icon: Scissors },
  { title: "Управление мастерами", desc: "Профили, специализации, расписание", icon: UserCheck },
  { title: "Пользователи системы", desc: "Администраторы, модераторы", icon: Users },
  { title: "Роли и доступ", desc: "Настройка прав для ролей", icon: Shield },
  { title: "Интеграции", desc: "Подключения к внешним сервисам", icon: Link },
];

const emptyForm = { name: "", phone: "", address: "", email: "", workHours: "" };

const AdminSettings = () => {
  const settings = useSalonSettings();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (isDirty) return;

    setForm({
      name: settings.name || "",
      phone: settings.phone || "",
      address: settings.address || "",
      email: settings.email || "",
      workHours: settings.workHours || "",
    });
  }, [settings, isDirty]);

  const saveMutation = useMutation({
    mutationFn: async () => backend.updateSalonSettings(form),
    onSuccess: () => {
      toast.success("Настройки сохранены");
      setIsDirty(false);
      queryClient.invalidateQueries({ queryKey: ["salon-settings"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const handleChange = (field: keyof typeof emptyForm, value: string) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const settingsCards = useMemo(() => settingSections, []);

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Настройки</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Управление параметрами системы</p>
        </div>

        <Card className="p-4 sm:p-6 shadow-card">
          <div className="flex items-center gap-2 mb-4 sm:mb-6">
            <Building2 className="h-4 w-4 text-primary" />
            <h2 className="font-heading text-sm sm:text-base font-semibold">Информация о салоне</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 max-w-2xl">
            <div className="space-y-2">
              <Label className="font-ui text-sm">Название</Label>
              <Input value={form.name} onChange={(e) => handleChange("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="font-ui text-sm">Телефон</Label>
              <Input value={form.phone} onChange={(e) => handleChange("phone", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="font-ui text-sm">Адрес</Label>
              <Input value={form.address} onChange={(e) => handleChange("address", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="font-ui text-sm">Email</Label>
              <Input value={form.email} onChange={(e) => handleChange("email", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="font-ui text-sm">Часы работы</Label>
              <Input value={form.workHours} onChange={(e) => handleChange("workHours", e.target.value)} />
            </div>
          </div>
          <Button variant="gradient" size="sm" className="mt-4 sm:mt-6 w-full sm:w-auto" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? "Сохраняем..." : "Сохранить"}
          </Button>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {settingsCards.map((s, i) => (
            <Card key={i} className="p-4 sm:p-5 shadow-card hover:shadow-elevated transition-shadow cursor-pointer group">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg bg-secondary flex items-center justify-center group-hover:bg-primary/10 transition-colors shrink-0">
                  <s.icon className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-heading text-xs sm:text-sm font-semibold">{s.title}</h3>
                  <p className="font-ui text-[10px] sm:text-xs text-muted-foreground">{s.desc}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminSettings;
