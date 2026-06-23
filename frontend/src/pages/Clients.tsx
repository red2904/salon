import { useState } from "react";
import { ListSkeleton, TableSkeleton } from "@/components/Skeletons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Shield, UserCheck, X, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const Clients = () => {
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["admin-clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: appointmentCounts = {} } = useQuery({
    queryKey: ["admin-client-appointments"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("user_id");
      if (error) throw error;
      const counts: Record<string, number> = {};
      data.forEach((a: any) => { counts[a.user_id] = (counts[a.user_id] || 0) + 1; });
      return counts;
    },
  });

  const { data: userRoles = [] } = useQuery({
    queryKey: ["admin-user-roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("*");
      if (error) throw error;
      return data;
    },
  });

  const getRolesForUser = (userId: string) => {
    return userRoles.filter((r: any) => r.user_id === userId).map((r: any) => r.role);
  };

  const addRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "master" | "client" }) => {
      const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Роль добавлена");
      queryClient.invalidateQueries({ queryKey: ["admin-user-roles"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const removeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "admin" | "master" | "client" }) => {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Роль удалена");
      queryClient.invalidateQueries({ queryKey: ["admin-user-roles"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const filtered = clients.filter((c: any) => {
    const q = search.toLowerCase();
    return !q || c.full_name?.toLowerCase().includes(q) || c.phone?.includes(q);
  });

  const roleBadge = (role: string) => {
    const styles: Record<string, string> = {
      admin: "bg-destructive/10 text-destructive",
      master: "bg-primary/10 text-primary",
      client: "bg-muted text-muted-foreground",
    };
    const labels: Record<string, string> = {
      admin: "Админ",
      master: "Мастер",
      client: "Клиент",
    };
    return (
      <span key={role} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-ui text-[10px] font-medium ${styles[role] || styles.client}`}>
        {role === "admin" && <Shield className="h-3 w-3" />}
        {role === "master" && <UserCheck className="h-3 w-3" />}
        {labels[role] || role}
      </span>
    );
  };

  const ClientDetailPanel = () => {
    if (!selectedClient) return null;
    return (
      <div className="space-y-6">
        <div className="text-center">
          <div className="h-16 w-16 rounded-full gradient-primary flex items-center justify-center mx-auto mb-3">
            <span className="font-heading text-xl font-bold text-primary-foreground">
              {(selectedClient.full_name || "?").charAt(0)}
            </span>
          </div>
          <h3 className="font-heading text-lg font-semibold">{selectedClient.full_name}</h3>
          <p className="font-ui text-sm text-muted-foreground">{selectedClient.phone || "Телефон не указан"}</p>
          <div className="flex flex-wrap justify-center gap-1 mt-2">
            {getRolesForUser(selectedClient.user_id).map((r: string) => roleBadge(r))}
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div>
            <p className="font-ui text-xs text-muted-foreground">Фамилия</p>
            <p className="font-body">{selectedClient.last_name || "—"}</p>
          </div>
          <div>
            <p className="font-ui text-xs text-muted-foreground">Имя</p>
            <p className="font-body">{selectedClient.first_name || "—"}</p>
          </div>
          <div>
            <p className="font-ui text-xs text-muted-foreground">Отчество</p>
            <p className="font-body">{selectedClient.patronymic || "—"}</p>
          </div>
          <div>
            <p className="font-ui text-xs text-muted-foreground">Дата рождения</p>
            <p className="font-body">{selectedClient.birth_date || "Не указана"}</p>
          </div>
          <div>
            <p className="font-ui text-xs text-muted-foreground">Записей</p>
            <p className="font-heading text-lg font-bold">{(appointmentCounts as any)[selectedClient.user_id] || 0}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-border space-y-3">
          <p className="font-ui text-xs font-medium text-muted-foreground uppercase tracking-wider">Управление ролями</p>
          <div className="space-y-1.5">
            {getRolesForUser(selectedClient.user_id).map((role: string) => (
              <div key={role} className="flex items-center justify-between py-1">
                {roleBadge(role)}
                {role !== "client" && (
                  <button
                    onClick={() => removeRoleMutation.mutate({ userId: selectedClient.user_id, role: role as "admin" | "master" | "client" })}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                    title="Удалить роль"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {(() => {
            const currentRoles = getRolesForUser(selectedClient.user_id);
            const availableRoles = (["admin", "master"] as const).filter(r => !currentRoles.includes(r));
            if (availableRoles.length === 0) return null;
            return (
              <div className="flex gap-2">
                {availableRoles.map(role => (
                  <Button
                    key={role}
                    variant="outline"
                    size="sm"
                    className="text-xs flex-1"
                    onClick={() => addRoleMutation.mutate({ userId: selectedClient.user_id, role })}
                  >
                    {role === "admin" ? <Shield className="h-3 w-3 mr-1" /> : <UserCheck className="h-3 w-3 mr-1" />}
                    {role === "admin" ? "Админ" : "Мастер"}
                  </Button>
                ))}
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Клиенты</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">{clients.length} клиентов в базе</p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Имя или телефон" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10 max-w-sm" />
        </div>

        {isLoading ? (
          isMobile ? <ListSkeleton rows={5} /> : <TableSkeleton rows={5} cols={5} />
        ) : (
          <>
            {/* Mobile: card list */}
            {isMobile ? (
              <div className="space-y-3">
                {filtered.map((client: any) => {
                  const roles = getRolesForUser(client.user_id);
                  return (
                    <Card
                      key={client.id}
                      className="p-4 shadow-card active:scale-[0.98] transition-transform cursor-pointer"
                      onClick={() => setSelectedClient(client)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center shrink-0">
                          <span className="font-ui text-sm font-bold text-primary">{(client.full_name || "?").charAt(0)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-body text-sm font-medium truncate">{client.full_name || "—"}</p>
                          <p className="font-ui text-xs text-muted-foreground">{client.phone || "Нет телефона"}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-ui text-xs text-muted-foreground">{(appointmentCounts as any)[client.user_id] || 0} визитов</p>
                          <div className="flex flex-wrap gap-1 mt-1 justify-end">
                            {roles.map((r: string) => roleBadge(r))}
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">Клиенты не найдены</p>
                )}
              </div>
            ) : (
              /* Desktop: table + side panel */
              <div className="flex gap-6">
              <Card className="flex-1 shadow-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/30">
                        <th className="text-left font-ui text-xs font-medium text-muted-foreground px-4 py-3">Клиент</th>
                        <th className="text-left font-ui text-xs font-medium text-muted-foreground px-4 py-3">Роли</th>
                        <th className="text-left font-ui text-xs font-medium text-muted-foreground px-4 py-3">Телефон</th>
                        <th className="text-center font-ui text-xs font-medium text-muted-foreground px-4 py-3">Визиты</th>
                        <th className="text-left font-ui text-xs font-medium text-muted-foreground px-4 py-3">Регистрация</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((client: any) => {
                        const roles = getRolesForUser(client.user_id);
                        return (
                          <tr
                            key={client.id}
                            onClick={() => setSelectedClient(client)}
                            className={`border-b border-border cursor-pointer transition-colors ${selectedClient?.id === client.id ? "bg-accent" : "hover:bg-muted/30"}`}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center">
                                  <span className="font-ui text-xs font-bold text-primary">{(client.full_name || "?").charAt(0)}</span>
                                </div>
                                <span className="font-body text-sm font-medium">{client.full_name || "—"}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-1">
                                {roles.map((r: string) => roleBadge(r))}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-ui text-sm text-muted-foreground">{client.phone || "—"}</td>
                            <td className="px-4 py-3 font-ui text-sm text-center">{(appointmentCounts as any)[client.user_id] || 0}</td>
                            <td className="px-4 py-3 font-ui text-sm text-muted-foreground">
                              {new Date(client.created_at).toLocaleDateString("ru-RU")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {filtered.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">Клиенты не найдены</p>
                  )}
                </div>
                </Card>

                {selectedClient && (
                  <Card className="w-80 shrink-0 p-6 shadow-card">
                    <ClientDetailPanel />
                  </Card>
                )}
              </div>
            )}

            {/* Mobile: Sheet for client detail */}
            {isMobile && (
              <Sheet open={!!selectedClient} onOpenChange={(open) => { if (!open) setSelectedClient(null); }}>
                <SheetContent side="right" className="w-full sm:max-w-sm overflow-y-auto">
                  <SheetHeader>
                    <SheetTitle className="font-heading">Клиент</SheetTitle>
                  </SheetHeader>
                  <div className="mt-4">
                    <ClientDetailPanel />
                  </div>
                </SheetContent>
              </Sheet>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
};

export default Clients;
