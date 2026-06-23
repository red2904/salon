import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { translateError } from "@/lib/errorTranslation";
import { ArrowLeft } from "lucide-react";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";

const Auth = () => {
  const [searchParams] = useSearchParams();
  const [isSignup, setIsSignup] = useState(searchParams.get("tab") === "signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [patronymic, setPatronymic] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [showEmailSent, setShowEmailSent] = useState(false);
  const navigate = useNavigate();
  const { user, isMaster, isAdmin } = useAuth();
  const salon = useSalonSettings();

  useEffect(() => {
    if (loading || !user) return;

    if (isMaster && !isAdmin) {
      navigate("/master", { replace: true });
    } else {
      navigate("/cabinet", { replace: true });
    }
  }, [user, loading, isMaster, isAdmin, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignup) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: firstName,
              last_name: lastName,
              patronymic,
              full_name: [lastName, firstName, patronymic].filter(Boolean).join(" "),
              phone,
            },
            emailRedirectTo: `${window.location.origin}/cabinet`,
          },
        });
        if (error) throw error;
        toast.success("Письмо с подтверждением отправлено на вашу почту");
        setShowEmailSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      toast.success("Письмо отправлено повторно");
    } catch (err: any) {
      toast.error(translateError(err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen gradient-mesh flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex w-[480px] gradient-primary relative overflow-hidden flex-col justify-between p-12">
        <div className="absolute inset-0 bg-black/10" />
        <div className="relative z-10 flex items-center gap-3">
          <Logo className="bg-white/20 backdrop-blur-sm" />
          <span className="font-heading text-lg font-bold text-primary-foreground">{salon.name}</span>
        </div>
        <div className="relative z-10">
          <h2 className="font-heading text-3xl font-bold text-primary-foreground leading-tight">
            Ваш персональный
            <br />салон красоты
          </h2>
          <p className="font-body text-primary-foreground/70 mt-4 text-base leading-relaxed">
            Запись онлайн, история визитов, персональные рекомендации и многое другое в личном кабинете.
          </p>
        </div>
        <p className="relative z-10 font-ui text-xs text-primary-foreground/50">© 2026 {salon.name}</p>
      </div>

      {/* Right form */}
      <div className="flex-1 flex flex-col">
        <div className="px-6 py-4">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-2 font-ui text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            На главную
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6">
          <div className="w-full max-w-sm space-y-8">
            {showEmailSent ? (
              <>
                <div className="text-center space-y-4">
                  <div className="mx-auto h-16 w-16 rounded-2xl bg-primary/5 flex items-center justify-center">
                    <Mail className="h-8 w-8 text-primary" />
                  </div>
                  <h1 className="font-heading text-2xl font-bold tracking-tight">Проверьте почту</h1>
                  <p className="font-body text-sm text-muted-foreground">
                    Мы отправили письмо со ссылкой для подтверждения на <span className="font-semibold text-foreground">{email}</span>
                  </p>
                  <p className="font-body text-xs text-muted-foreground">
                    Перейдите по ссылке в письме, чтобы завершить регистрацию. Если письмо не пришло, проверьте папку «Спам».
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="w-full"
                  size="lg"
                  disabled={loading}
                  onClick={handleResendEmail}
                >
                  {loading ? "Отправляем..." : "Отправить письмо повторно"}
                </Button>
                <button
                  onClick={() => setShowEmailSent(false)}
                  className="font-body text-sm text-center text-muted-foreground hover:text-foreground w-full block"
                >
                  ← Назад к регистрации
                </button>
              </>
            ) : (
              <>
                <div>
                  <h1 className="font-heading text-2xl font-bold tracking-tight">
                    {isSignup ? "Создать аккаунт" : "Вход"}
                  </h1>
                  <p className="font-body text-sm text-muted-foreground mt-2">
                    {isSignup ? "Зарегистрируйтесь для онлайн-записи" : "Войдите в личный кабинет"}
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {isSignup && (
                    <>
                      <div className="space-y-2">
                        <Label className="font-ui text-sm">Фамилия *</Label>
                        <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Иванова" required />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="font-ui text-sm">Имя *</Label>
                          <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Анна" required />
                        </div>
                        <div className="space-y-2">
                          <Label className="font-ui text-sm">Отчество</Label>
                          <Input value={patronymic} onChange={(e) => setPatronymic(e.target.value)} placeholder="Петровна" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="font-ui text-sm">Телефон *</Label>
                        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+7 (999) 123-45-67" required />
                      </div>
                    </>
                  )}
                  <div className="space-y-2">
                    <Label className="font-ui text-sm">Email *</Label>
                    <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" required />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-ui text-sm">Пароль *</Label>
                    <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 6 символов" required minLength={6} />
                  </div>
                  <Button type="submit" variant="gradient" className="w-full" size="lg" disabled={loading}>
                    {loading ? "Загрузка..." : isSignup ? "Создать аккаунт" : "Войти"}
                  </Button>
                </form>

                <p className="font-body text-sm text-center text-muted-foreground">
                  {isSignup ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
                  <button onClick={() => setIsSignup(!isSignup)} className="text-primary font-medium hover:underline">
                    {isSignup ? "Войти" : "Зарегистрироваться"}
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
