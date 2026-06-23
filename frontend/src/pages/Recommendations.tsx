import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AdminLayout from "@/components/AdminLayout";
import { backend, recommendationsApi, RecommendationItem } from "@/lib/api";
import { translateError } from "@/lib/errorTranslation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, RefreshCw, Search, Send, Phone, UserCheck, Scissors, Clock3, Target } from "lucide-react";
import { toast } from "sonner";

const segmentOptions = [
  { value: "", label: "Все сегменты" },
  { value: "birthday", label: "Birthday" },
  { value: "winback", label: "Winback" },
  { value: "repeat_due", label: "Repeat due" },
  { value: "retention", label: "Retention" },
  { value: "soft_reactivation", label: "Soft reactivation" },
];

const priorityOptions = [
  { value: "", label: "Любой приоритет" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
];

const offerOptions = [
  { value: "", label: "Любой оффер" },
  { value: "birthday_bonus", label: "Birthday bonus" },
  { value: "winback_offer", label: "Winback offer" },
  { value: "service_repeat_offer", label: "Service repeat" },
  { value: "priority_slot", label: "Priority slot" },
  { value: "reactivation_soft", label: "Soft reactivation" },
];

function PriorityBadge({ value }: { value?: string | null }) {
  const cls = value === "high"
    ? "bg-destructive text-destructive-foreground"
    : value === "medium"
    ? "bg-secondary text-secondary-foreground"
    : "bg-background";
  return <Badge className={cls}>{value || "—"}</Badge>;
}

const Recommendations = () => {
  const queryClient = useQueryClient();
  const [segment, setSegment] = useState("");
  const [priority, setPriority] = useState("");
  const [offerType, setOfferType] = useState("");
  const [q, setQ] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["recommendations", segment, priority, offerType, q],
    queryFn: () => recommendationsApi.list({
      segment: segment || undefined,
      priority: priority || undefined,
      offer_type: offerType || undefined,
      q: q || undefined,
      limit: 100,
      offset: 0,
    }),
  });

  const { data: summary = [] } = useQuery({
    queryKey: ["recommendations-summary"],
    queryFn: recommendationsApi.summary,
  });

  const rebuildMutation = useMutation({
    mutationFn: recommendationsApi.rebuild,
    onSuccess: async () => {
      toast.success("Скоринг обновлен");
      await queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      await queryClient.invalidateQueries({ queryKey: ["recommendations-summary"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const items = data?.items || [];
  const stats = useMemo(() => ({
    total: items.length,
    high: items.filter((x) => x.priority === "high").length,
    winback: items.filter((x) => x.recommended_segment === "winback").length,
    birthday: items.filter((x) => x.recommended_segment === "birthday").length,
  }), [items]);

  const sendToBroadcast = async (item: RecommendationItem) => {
    setSendingId(item.client_id);
    try {
      await backend.sendBroadcast({
        audience: "custom",
        clientIds: [item.client_id],
        message: item.message_preview || "",
      });
      toast.success("Клиент добавлен в рассылку");
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Рекомендации</h1>
            <p className="font-body text-sm text-muted-foreground mt-1">
              Персональные предложения для клиентов и рассылок
            </p>
            <p className="font-ui text-xs text-muted-foreground mt-1">ML API: {recommendationsApi.baseUrl}</p>
          </div>
          <Button variant="gradient" onClick={() => rebuildMutation.mutate()} disabled={rebuildMutation.isPending}>
            <RefreshCw className={`h-4 w-4 mr-2 ${rebuildMutation.isPending ? "animate-spin" : ""}`} />
            {rebuildMutation.isPending ? "Пересчитываем..." : "Обновить скоринг"}
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-3"><Sparkles className="h-5 w-5 text-primary" /><div><p className="font-heading text-base sm:text-xl font-bold">{stats.total}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Всего рекомендаций</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-3"><Target className="h-5 w-5 text-destructive" /><div><p className="font-heading text-base sm:text-xl font-bold">{stats.high}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Высокий приоритет</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-3"><RefreshCw className="h-5 w-5 text-amber-500" /><div><p className="font-heading text-base sm:text-xl font-bold">{stats.winback}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Winback</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-3"><Sparkles className="h-5 w-5 text-pink-500" /><div><p className="font-heading text-base sm:text-xl font-bold">{stats.birthday}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Birthday</p></div></div></Card>
        </div>

        <Card className="p-4 sm:p-6 shadow-card space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select value={segment} onChange={(e) => setSegment(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
              {segmentOptions.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
              {priorityOptions.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
            <select value={offerType} onChange={(e) => setOfferType(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
              {offerOptions.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
              <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Имя или телефон" />
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-6 shadow-card">
          <h2 className="font-heading text-sm sm:text-base font-semibold mb-4">Сводка сегментов</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {summary.map((row: any, idx: number) => (
              <div key={idx} className="rounded-xl border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-ui text-sm font-medium">{row.recommended_segment}</p>
                    <p className="font-ui text-xs text-muted-foreground">priority: {row.priority}</p>
                  </div>
                  <Badge variant="outline">{row.cnt}</Badge>
                </div>
                <p className="font-ui text-xs text-muted-foreground mt-2">
                  avg churn: {row.avg_churn_score} · avg return_30d: {row.avg_return_30d_score}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          {isLoading && <Card className="p-6 shadow-card"><p className="text-sm text-muted-foreground">Загрузка рекомендаций...</p></Card>}
          {!isLoading && items.length === 0 && <Card className="p-6 shadow-card"><p className="text-sm text-muted-foreground">Рекомендаций пока нет</p></Card>}

          {items.map((item) => (
            <Card key={`${item.client_id}-${item.snapshot_date}`} className="p-4 sm:p-6 shadow-card">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="space-y-4 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-heading text-lg font-semibold">{item.full_name || "Клиент"}</h3>
                    <PriorityBadge value={item.priority} />
                    <Badge variant="outline">{item.recommended_segment || "—"}</Badge>
                    <Badge variant="secondary">{item.recommended_offer_type || "—"}</Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-sm">
                    <div className="rounded-xl border p-3">
                      <p className="font-ui text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />Контакт</p>
                      <p className="font-body mt-1">{item.phone || "—"}</p>
                    </div>
                    <div className="rounded-xl border p-3">
                      <p className="font-ui text-xs text-muted-foreground flex items-center gap-1"><UserCheck className="h-3 w-3" />Мастер</p>
                      <p className="font-body mt-1">{item.next_best_master_name || "—"}</p>
                    </div>
                    <div className="rounded-xl border p-3">
                      <p className="font-ui text-xs text-muted-foreground flex items-center gap-1"><Scissors className="h-3 w-3" />Услуга</p>
                      <p className="font-body mt-1">{item.next_best_service_name || "—"}</p>
                    </div>
                    <div className="rounded-xl border p-3">
                      <p className="font-ui text-xs text-muted-foreground flex items-center gap-1"><Clock3 className="h-3 w-3" />Лучший час</p>
                      <p className="font-body mt-1">{item.best_contact_hour ?? "—"}:00</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-muted/40 p-3">
                      <p className="font-ui text-xs text-muted-foreground">Почему сейчас</p>
                      <p className="font-body text-sm mt-1">{item.why_now || "—"}</p>
                    </div>
                    <div className="rounded-xl bg-muted/40 p-3">
                      <p className="font-ui text-xs text-muted-foreground">Оффер</p>
                      <p className="font-body text-sm mt-1">{item.offer_title || "—"}</p>
                      <p className="font-ui text-xs text-muted-foreground mt-1">{item.offer_reason || ""}</p>
                    </div>
                    <div className="rounded-xl bg-muted/40 p-3">
                      <p className="font-ui text-xs text-muted-foreground">Скорая уверенность</p>
                      <p className="font-body text-sm mt-1">
                        churn: {typeof item.churn_score === "number" ? item.churn_score.toFixed(3) : "—"} ·
                        return_30d: {typeof item.return_30d_score === "number" ? item.return_30d_score.toFixed(3) : "—"}
                      </p>
                      <p className="font-ui text-xs text-muted-foreground mt-1">
                        master/service confidence: {typeof item.master_service_confidence === "number" ? item.master_service_confidence.toFixed(3) : "—"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="font-ui text-xs text-muted-foreground mb-2">Готовый текст</p>
                    <Textarea value={item.message_preview || ""} readOnly rows={4} className="resize-none" />
                  </div>
                </div>

                <div className="flex xl:flex-col gap-2 xl:w-56">
                  <Button className="flex-1" onClick={() => navigator.clipboard.writeText(item.message_preview || "").then(() => toast.success("Текст скопирован"))}>
                    Скопировать текст
                  </Button>
                  <Button variant="gradient" className="flex-1" onClick={() => sendToBroadcast(item)} disabled={sendingId === item.client_id}>
                    <Send className="h-4 w-4 mr-2" />
                    {sendingId === item.client_id ? "Отправка..." : "В рассылку"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AdminLayout>
  );
};

export default Recommendations;
