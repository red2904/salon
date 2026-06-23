import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Send, Target, Gift, Users, Megaphone, Sparkles, Search, UserCheck, Scissors, X, CheckSquare, Square, Copy, ExternalLink, Mail } from "lucide-react";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";
import { backend, recommendationsApi, RecommendationItem } from "@/lib/api";

const audiences = [
  { value: "all", label: "Все клиенты", desc: "Все зарегистрированные клиенты", icon: Users },
  { value: "inactive", label: "Неактивные", desc: "Не были >30 дней", icon: Target },
  { value: "lost", label: "Пропавшие", desc: "Не были >60 дней", icon: Gift },
];

const recommendationSegments = [
  { value: "", label: "Все рекомендации" },
  { value: "birthday", label: "Скоро день рождения" },
  { value: "winback", label: "Давно не был" },
  { value: "repeat_due", label: "Пора повторить" },
  { value: "retention", label: "Лояльные клиенты" },
  { value: "soft_reactivation", label: "Мягкое напоминание" },
];

function russianSegment(value?: string | null) {
  switch (value) {
    case "birthday": return "Скоро день рождения";
    case "winback": return "Давно не был";
    case "repeat_due": return "Пора повторить";
    case "retention": return "Лояльный клиент";
    case "soft_reactivation": return "Мягкое напоминание";
    default: return "Рекомендация";
  }
}

function russianOffer(value?: string | null) {
  switch (value) {
    case "birthday_bonus": return "Бонус ко дню рождения";
    case "winback_offer": return "Специальное персональное предложение";
    case "service_repeat_offer": return "Напоминание о повторной записи";
    case "priority_slot": return "Удобное окно у мастера";
    case "reactivation_soft": return "Мягкое напоминание";
    default: return "Персональное предложение";
  }
}

function firstName(fullName?: string | null) {
  if (!fullName) return "Здравствуйте";
  const parts = fullName.trim().split(/\s+/);
  return parts[1] || parts[0] || "Здравствуйте";
}

function buildRecommendationKey(item: RecommendationItem) {
  return [
    item.client_id,
    item.recommended_segment || "",
    item.recommended_offer_type || "",
    item.next_best_master_name || "",
    item.next_best_service_name || "",
    item.offer_title || "",
    item.snapshot_date || "",
  ].join("|");
}

function buildBeautifulMessage(item: RecommendationItem) {
  const name = firstName(item.full_name);
  const service = item.next_best_service_name;
  const master = item.next_best_master_name;
  const bookingLink = "https://salon.rpdx.ru/auth";

  if (item.recommended_segment === "birthday") {
    if (service && master) {
      return `${name}, с наступающим днём рождения! Для вас подготовили приятный бонус на ${service.toLowerCase()} у мастера ${master}. Если захотите, ответьте на это сообщение — мы быстро подберём удобное время. Записаться самостоятельно тоже можно здесь: ${bookingLink}`;
    }
    return `${name}, с наступающим днём рождения! Для вас подготовили приятный бонус на следующую запись. Если захотите, ответьте на это сообщение — мы быстро подберём удобное время. Записаться самостоятельно тоже можно здесь: ${bookingLink}`;
  }

  if (item.recommended_segment === "winback") {
    if (service && master) {
      return `${name}, давно вас не видели. Для вас подготовили персональное предложение на ${service.toLowerCase()} у мастера ${master}. Если ответите на это сообщение, подберём удобные окна. Записаться также можно здесь: ${bookingLink}`;
    }
    return `${name}, давно вас не видели. Для вас подготовили персональное предложение на следующую запись. Если захотите, ответьте на это сообщение — мы быстро подберём удобное время. Также можно записаться здесь: ${bookingLink}`;
  }

  if (item.recommended_segment === "repeat_due") {
    if (service && master) {
      return `${name}, похоже, подошло время для повторной записи на ${service.toLowerCase()} у мастера ${master}. Если захотите, ответьте на это сообщение — мы предложим ближайшие удобные окна. Записаться самостоятельно можно здесь: ${bookingLink}`;
    }
    return `${name}, похоже, подошло время для повторной записи. Если захотите, ответьте на это сообщение — мы быстро подберём удобное время. Записаться самостоятельно можно здесь: ${bookingLink}`;
  }

  if (service && master) {
    return `${name}, для вас есть персональное предложение на ${service.toLowerCase()} у мастера ${master}. Если захотите, ответьте на это сообщение — мы предложим ближайшие удобные окна. Также можно записаться здесь: ${bookingLink}`;
  }

  return `${name}, для вас есть персональное предложение на следующую запись. Если захотите, ответьте на это сообщение — мы быстро подберём удобное время. Записаться самостоятельно можно здесь: ${bookingLink}`;
}

type DisplayItem = RecommendationItem & {
  recommendationKey: string;
  localMessage: string;
};

const Marketing = () => {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"regular" | "smart">("regular");

  const [audience, setAudience] = useState("all");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const [segment, setSegment] = useState("");
  const [search, setSearch] = useState("");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [editedMessages, setEditedMessages] = useState<Record<string, string>>({});
  const [excludedKeys, setExcludedKeys] = useState<string[]>([]);
  const [smartSending, setSmartSending] = useState(false);
  const [llmGeneratingKey, setLlmGeneratingKey] = useState<string | null>(null);

  const { data: totalAppointments = 0 } = useQuery({
    queryKey: ["marketing-appointments-count"],
    queryFn: async () => {
      const { count } = await supabase.from("appointments").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: totalClients = 0 } = useQuery({
    queryKey: ["marketing-clients-count"],
    queryFn: async () => {
      const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: emailClients = 0 } = useQuery({
    queryKey: ["marketing-email-count"],
    queryFn: async () => {
      const { count } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      return count || 0;
    },
  });

  const { data: totalRevenue = 0 } = useQuery({
    queryKey: ["marketing-revenue"],
    queryFn: async () => {
      const { data } = await supabase
        .from("appointments")
        .select("services(price)")
        .in("status", ["upcoming", "completed"]);
      return (data || []).reduce((s: number, a: any) => s + (a.services?.price || 0), 0);
    },
  });

  const { data: smartData, isLoading: smartLoading } = useQuery({
    queryKey: ["smart-recommendations", segment, search],
    queryFn: () => recommendationsApi.list({
      segment: segment || undefined,
      q: search || undefined,
      limit: 200,
      offset: 0,
    }),
    enabled: tab === "smart",
  });

  const { data: smartSummary = [] } = useQuery({
    queryKey: ["smart-recommendations-summary"],
    queryFn: recommendationsApi.summary,
    enabled: tab === "smart",
  });

  const { data: sentState } = useQuery({
    queryKey: ["sent-recommendation-keys"],
    queryFn: backend.getSentRecommendationKeys,
    enabled: tab === "smart",
  });

  const rebuildMutation = useMutation({
    mutationFn: recommendationsApi.rebuild,
    onSuccess: async () => {
      toast.success("Рекомендации обновлены");
      await queryClient.invalidateQueries({ queryKey: ["smart-recommendations"] });
      await queryClient.invalidateQueries({ queryKey: ["smart-recommendations-summary"] });
    },
    onError: (err: any) => toast.error(translateError(err.message)),
  });

  const visibleItems: DisplayItem[] = useMemo(() => {
    const rawItems = smartData?.items || [];
    const sentKeys = new Set((sentState?.items || []) as string[]);

    const sorted = [...rawItems].sort((a, b) => {
      const ad = new Date(a.snapshot_date || 0).getTime();
      const bd = new Date(b.snapshot_date || 0).getTime();
      return bd - ad;
    });

    const latestByClient = new Map<string, RecommendationItem>();
    for (const item of sorted) {
      if (!latestByClient.has(item.client_id)) {
        latestByClient.set(item.client_id, item);
      }
    }

    return Array.from(latestByClient.values())
      .map((item) => {
        const recommendationKey = buildRecommendationKey(item);
        return {
          ...item,
          recommendationKey,
          localMessage: editedMessages[recommendationKey] ?? buildBeautifulMessage(item),
        };
      })
      .filter((item) => !excludedKeys.includes(item.recommendationKey))
      .filter((item) => !sentKeys.has(item.recommendationKey));
  }, [smartData, sentState, editedMessages, excludedKeys]);

  const selectedVisible = visibleItems.filter((x) => selectedKeys.includes(x.recommendationKey));
  const selectedCount = selectedVisible.length;

  const smartStats = useMemo(() => {
    return {
      total: visibleItems.length,
      selected: selectedCount,
      birthday: visibleItems.filter((x) => x.recommended_segment === "birthday").length,
      winback: visibleItems.filter((x) => x.recommended_segment === "winback").length,
    };
  }, [visibleItems, selectedCount]);

  const handleSend = async () => {
    if (!message.trim()) {
      toast.error("Введите текст сообщения");
      return;
    }
    setSending(true);
    try {
      const result = await backend.sendBroadcast({ audience, message: message.trim() });
      if (result?.sent === 0) {
        toast.info(result?.message || "Нет получателей для рассылки");
      } else {
        toast.success(`Отправлено ${result?.sent} из ${result?.total} сообщений`);
        setMessage("");
      }
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setSending(false);
    }
  };

  const toggleSelected = (recommendationKey: string) => {
    setSelectedKeys((prev) => prev.includes(recommendationKey) ? prev.filter((x) => x !== recommendationKey) : [...prev, recommendationKey]);
  };

  const selectAllVisible = () => {
    setSelectedKeys(visibleItems.map((x) => x.recommendationKey));
  };

  const clearSelection = () => setSelectedKeys([]);

  const toggleExclude = (recommendationKey: string) => {
    setExcludedKeys((prev) => prev.includes(recommendationKey) ? prev.filter((x) => x !== recommendationKey) : [...prev, recommendationKey]);
    setSelectedKeys((prev) => prev.filter((x) => x !== recommendationKey));
  };

  const copySelectedTexts = async () => {
    if (selectedVisible.length === 0) {
      toast.error("Сначала выберите клиентов");
      return;
    }
    const text = selectedVisible.map((item) => {
      const name = item.full_name || item.client_id;
      return `${name}\n${item.localMessage.trim()}`;
    }).join("\n\n--------------------\n\n");
    await navigator.clipboard.writeText(text);
    toast.success("Выбранные тексты скопированы");
  };

  const sendSelected = async () => {
    if (selectedVisible.length === 0) {
      toast.error("Сначала выберите клиентов");
      return;
    }

    const payloadItems = selectedVisible
      .map((item) => ({
        clientId: item.client_id,
        message: item.localMessage.trim(),
        recommendationKey: item.recommendationKey,
      }))
      .filter((x) => x.message);

    if (payloadItems.length === 0) {
      toast.error("Нет сообщений для отправки");
      return;
    }

    setSmartSending(true);
    try {
      const result = await backend.sendPersonalBroadcast({ items: payloadItems });
      toast.success(`Персонально отправлено ${result?.sent ?? 0} из ${result?.total ?? payloadItems.length}`);
      setSelectedKeys([]);
      await queryClient.invalidateQueries({ queryKey: ["sent-recommendation-keys"] });
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setSmartSending(false);
    }
  };

  const generateLlmMessage = async (item: DisplayItem) => {
    setLlmGeneratingKey(item.recommendationKey);
    try {
      const res = await recommendationsApi.generateOfferMessage({
        full_name: item.full_name ?? null,
        recommended_segment: item.recommended_segment ?? null,
        recommended_offer_type: item.recommended_offer_type ?? null,
        offer_title: item.offer_title ?? null,
        why_now: item.why_now ?? null,
        next_best_master_name: item.next_best_master_name ?? null,
        next_best_service_name: item.next_best_service_name ?? null,
        favorite_master_name: item.favorite_master_name ?? null,
        favorite_service_name: item.favorite_service_name ?? null,
        master_service_confidence: item.master_service_confidence ?? null,
        message_preview: item.message_preview ?? null,
        booking_url: "https://salon.rpdx.ru/auth",
        prefer_llm: true,
      });
      setEditedMessages((prev) => ({ ...prev, [item.recommendationKey]: res.message }));
      toast.success(res.source === "llm" ? "Текст сгенерирован моделью" : "Использован шаблон (LLM недоступен)");
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setLlmGeneratingKey(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight">Маркетинг</h1>
          <p className="font-body text-sm text-muted-foreground mt-1">Обычные и рекомендательные рассылки</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-2 sm:gap-3"><div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-secondary flex items-center justify-center shrink-0"><Send className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div><div className="min-w-0"><p className="font-heading text-base sm:text-xl font-bold">{totalAppointments}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Записей</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-2 sm:gap-3"><div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-secondary flex items-center justify-center shrink-0"><Users className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div><div className="min-w-0"><p className="font-heading text-base sm:text-xl font-bold">{totalClients}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Клиентов</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-2 sm:gap-3"><div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Mail className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div><div className="min-w-0"><p className="font-heading text-base sm:text-xl font-bold">{emailClients}</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Email</p></div></div></Card>
          <Card className="p-3 sm:p-5 shadow-card"><div className="flex items-center gap-2 sm:gap-3"><div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-secondary flex items-center justify-center shrink-0"><Target className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div><div className="min-w-0"><p className="font-heading text-base sm:text-xl font-bold truncate">{totalRevenue.toLocaleString()} ₽</p><p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Выручка</p></div></div></Card>
        </div>

        <Card className="p-2 shadow-card">
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setTab("regular")} className={`rounded-xl px-4 py-3 text-sm font-medium transition ${tab === "regular" ? "bg-primary text-primary-foreground" : "bg-muted/50 hover:bg-muted"}`}>Обычная рассылка</button>
            <button onClick={() => setTab("smart")} className={`rounded-xl px-4 py-3 text-sm font-medium transition ${tab === "smart" ? "bg-primary text-primary-foreground" : "bg-muted/50 hover:bg-muted"}`}>Рекомендательная</button>
          </div>
        </Card>

        {tab === "regular" && (
          <Card className="p-4 sm:p-6 shadow-card space-y-4 sm:space-y-5">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Megaphone className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div>
              <div>
                <h2 className="font-heading text-sm sm:text-base font-semibold">Email-рассылка</h2>
                <p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Одно общее письмо на выбранную аудиторию</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-ui text-sm font-medium">Аудитория</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                {audiences.map((a) => (
                  <button key={a.value} onClick={() => setAudience(a.value)} className={`p-3 sm:p-4 rounded-xl border text-left transition-all ${audience === a.value ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"}`}>
                    <div className="flex items-center gap-2 mb-0.5 sm:mb-1"><a.icon className={`h-4 w-4 ${audience === a.value ? "text-primary" : "text-muted-foreground"}`} /><span className="font-ui text-xs sm:text-sm font-medium">{a.label}</span></div>
                    <p className="font-ui text-[10px] sm:text-xs text-muted-foreground">{a.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-ui text-sm font-medium">Сообщение</p>
              <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Введите текст рассылки..." rows={4} className="resize-none" />
              <p className="font-ui text-xs text-muted-foreground">{message.length} символов · Получателей: {emailClients}</p>
            </div>

            <Button variant="gradient" onClick={handleSend} disabled={sending || !message.trim()} className="w-full sm:w-auto">
              <Send className="h-4 w-4 mr-2" />
              {sending ? "Отправка..." : "Отправить рассылку"}
            </Button>
          </Card>
        )}

        {tab === "smart" && (
          <div className="space-y-4">
            <Card className="p-4 sm:p-6 shadow-card">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-primary" /></div>
                    <div>
                      <h2 className="font-heading text-sm sm:text-base font-semibold">Рекомендательная рассылка</h2>
                      <p className="font-ui text-[10px] sm:text-xs text-muted-foreground">Без дублей, на понятном русском и с персональной отправкой</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => rebuildMutation.mutate()} disabled={rebuildMutation.isPending}>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {rebuildMutation.isPending ? "Обновляем..." : "Обновить рекомендации"}
                  </Button>
                  <Button asChild variant="outline">
                    <a href="https://salon.rpdx.ru/auth" target="_blank" rel="noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Ссылка на запись
                    </a>
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="p-3"><p className="text-xs text-muted-foreground">В списке</p><p className="text-lg font-semibold">{smartStats.total}</p></Card>
                <Card className="p-3"><p className="text-xs text-muted-foreground">Выбрано</p><p className="text-lg font-semibold">{smartStats.selected}</p></Card>
                <Card className="p-3"><p className="text-xs text-muted-foreground">Скоро ДР</p><p className="text-lg font-semibold">{smartStats.birthday}</p></Card>
                <Card className="p-3"><p className="text-xs text-muted-foreground">Давно не были</p><p className="text-lg font-semibold">{smartStats.winback}</p></Card>
              </div>
            </Card>

            <Card className="p-4 sm:p-6 shadow-card space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <select value={segment} onChange={(e) => setSegment(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm">
                  {recommendationSegments.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
                <div className="relative md:col-span-2">
                  <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по имени или телефону" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={selectAllVisible}><CheckSquare className="h-4 w-4 mr-2" />Выбрать всех</Button>
                <Button variant="outline" onClick={clearSelection}><Square className="h-4 w-4 mr-2" />Снять выбор</Button>
                <Button variant="outline" onClick={copySelectedTexts}><Copy className="h-4 w-4 mr-2" />Скопировать выбранные тексты</Button>
                <Button variant="gradient" onClick={sendSelected} disabled={smartSending || selectedCount === 0}>
                  <Send className="h-4 w-4 mr-2" />
                  {smartSending ? "Отправка..." : "Отправить выбранным"}
                </Button>
              </div>
            </Card>

            <Card className="p-4 sm:p-6 shadow-card">
              <h3 className="font-heading text-sm sm:text-base font-semibold mb-4">Сводка рекомендаций</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {smartSummary.map((row: any, idx: number) => (
                  <div key={idx} className="rounded-xl border p-3">
                    <p className="text-sm font-medium">{russianSegment(row.recommended_segment)}</p>
                    <p className="text-xs text-muted-foreground mt-1">Приоритет: {row.priority || "—"} · Клиентов: {row.cnt}</p>
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-4">
              {smartLoading && <Card className="p-6 shadow-card"><p className="text-sm text-muted-foreground">Загрузка рекомендаций...</p></Card>}
              {!smartLoading && visibleItems.length === 0 && <Card className="p-6 shadow-card"><p className="text-sm text-muted-foreground">Актуальных рекомендаций нет</p></Card>}

              {visibleItems.map((item) => {
                const isSelected = selectedKeys.includes(item.recommendationKey);
                return (
                  <Card key={item.recommendationKey} className="p-4 sm:p-6 shadow-card">
                    <div className="flex items-start gap-3">
                      <button onClick={() => toggleSelected(item.recommendationKey)} className={`mt-1 h-5 w-5 rounded border flex items-center justify-center shrink-0 ${isSelected ? "bg-primary border-primary text-primary-foreground" : "bg-background"}`} aria-label="Выбрать клиента">
                        {isSelected ? <CheckSquare className="h-4 w-4" /> : null}
                      </button>

                      <div className="flex-1 min-w-0 space-y-4">
                        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                          <div>
                            <h3 className="font-heading text-lg font-semibold">{item.full_name || "Клиент"}</h3>
                            <p className="text-sm text-muted-foreground mt-1">{russianSegment(item.recommended_segment)} · {russianOffer(item.recommended_offer_type)}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => generateLlmMessage(item)}
                              disabled={llmGeneratingKey === item.recommendationKey}
                            >
                              <Sparkles className="h-4 w-4 mr-1" />
                              {llmGeneratingKey === item.recommendationKey ? "Генерация..." : "Текст (LLM)"}
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => toggleExclude(item.recommendationKey)}>
                              <X className="h-4 w-4 mr-1" />
                              Убрать
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                          <div className="rounded-xl border p-3">
                            <p className="text-xs text-muted-foreground flex items-center gap-1"><Users className="h-3 w-3" />Клиент</p>
                            <p className="mt-1">{item.full_name || "—"}</p>
                            <p className="text-xs text-muted-foreground mt-1">{item.phone || "Телефон не указан"}</p>
                          </div>
                          <div className="rounded-xl border p-3">
                            <p className="text-xs text-muted-foreground flex items-center gap-1"><UserCheck className="h-3 w-3" />Мастер</p>
                            <p className="mt-1">{item.next_best_master_name || "Подобрать мастера"}</p>
                          </div>
                          <div className="rounded-xl border p-3">
                            <p className="text-xs text-muted-foreground flex items-center gap-1"><Scissors className="h-3 w-3" />Услуга</p>
                            <p className="mt-1">{item.next_best_service_name || "Подобрать услугу"}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div className="rounded-xl bg-muted/40 p-3">
                            <p className="text-xs text-muted-foreground">Почему рекомендуем написать</p>
                            <p className="text-sm mt-1">{item.why_now || item.offer_reason || "Персональная рекомендация сформирована автоматически"}</p>
                          </div>
                          <div className="rounded-xl bg-muted/40 p-3">
                            <p className="text-xs text-muted-foreground">Что рекомендуем предложить</p>
                            <p className="text-sm mt-1">{item.offer_title || russianOffer(item.recommended_offer_type)}</p>
                            <p className="text-xs text-muted-foreground mt-1">Быстрый доступ к записи: https://salon.rpdx.ru/auth</p>
                          </div>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground mb-2">Текст сообщения</p>
                          <Textarea
                            value={item.localMessage}
                            onChange={(e) => setEditedMessages((prev) => ({ ...prev, [item.recommendationKey]: e.target.value }))}
                            rows={5}
                            className="resize-y"
                            placeholder="Отредактируйте сообщение при необходимости"
                          />
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default Marketing;
