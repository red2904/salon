import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Clock, Star, ArrowRight, Zap, MapPin, Phone, Quote, ChevronLeft, ChevronRight, Heart, Shield, Calendar } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import Logo from "@/components/Logo";
import { useSalonSettings } from "@/hooks/useSalonSettings";
import heroImg from "@/assets/hero-salon.jpg";
import serviceHair from "@/assets/service-hair.jpg";
import serviceColoring from "@/assets/service-coloring.jpg";
import serviceManicure from "@/assets/service-manicure.jpg";
import serviceFacial from "@/assets/service-facial.jpg";
import serviceBrows from "@/assets/service-brows.jpg";
import serviceLashes from "@/assets/service-lashes.jpg";

const services = [
  { name: "Стрижка и укладка", price: "от 1 500 ₽", img: serviceHair },
  { name: "Окрашивание", price: "от 4 500 ₽", img: serviceColoring },
  { name: "Маникюр", price: "от 1 500 ₽", img: serviceManicure },
  { name: "Уход за лицом", price: "от 2 000 ₽", img: serviceFacial },
  { name: "Коррекция бровей", price: "от 800 ₽", img: serviceBrows },
  { name: "Ламинирование ресниц", price: "от 2 500 ₽", img: serviceLashes },
];

const reviews = [
  { name: "Анна М.", text: "Лучший салон в городе! Мастер Ольга творит чудеса с окрашиванием. Хожу уже полгода — всегда довольна результатом.", rating: 5 },
  { name: "Екатерина С.", text: "Очень удобная онлайн-запись, не нужно никуда звонить. Маникюр всегда идеальный, держится 3 недели минимум.", rating: 5 },
  { name: "Мария Д.", text: "Приятная атмосфера, профессиональные мастера, адекватные цены. Рекомендую всем подругам!", rating: 5 },
  { name: "Ирина К.", text: "Обожаю этот салон! Стрижка и укладка всегда на высоте. Мастера внимательные и аккуратные.", rating: 5 },
  { name: "Светлана Б.", text: "Записалась через сайт за минуту, очень удобно. Ламинирование ресниц — просто супер, эффект потрясающий!", rating: 5 },
];

const stats = [
  { value: "4.9", label: "Средний рейтинг" },
  { value: "3 000+", label: "Довольных клиентов" },
  { value: "12", label: "Мастеров" },
  { value: "6 лет", label: "На рынке" },
];

const steps = [
  { num: "01", title: "Выберите услугу", desc: "Просмотрите каталог услуг и выберите подходящую процедуру" },
  { num: "02", title: "Выберите мастера", desc: "Посмотрите профили мастеров, их работы и отзывы" },
  { num: "03", title: "Забронируйте время", desc: "Выберите удобную дату и время в онлайн-календаре" },
  { num: "04", title: "Наслаждайтесь", desc: "Приходите в салон и получайте удовольствие от результата" },
];

const Landing = () => {
  const salon = useSalonSettings();
  const navigate = useNavigate();
  const [currentReview, setCurrentReview] = useState(0);

  const nextReview = useCallback(() => {
    setCurrentReview((prev) => (prev + 1) % reviews.length);
  }, []);

  const prevReview = useCallback(() => {
    setCurrentReview((prev) => (prev - 1 + reviews.length) % reviews.length);
  }, []);

  useEffect(() => {
    const timer = setInterval(nextReview, 5000);
    return () => clearInterval(timer);
  }, [nextReview]);

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="fixed top-0 left-0 right-0 z-50 glass">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="font-heading text-lg font-bold tracking-tight text-foreground">{salon.name}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={() => navigate("/auth")}>
              Войти
            </Button>
            <Button size="sm" onClick={() => navigate("/auth?tab=signup")}>
              Записаться
            </Button>
          </div>
        </div>
      </header>

      {/* Hero — full viewport with stats at bottom */}
      <section className="min-h-screen flex flex-col">
        <div className="flex-1 flex items-center pt-16">
          <div className="max-w-7xl mx-auto px-6 w-full">
            <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
              {/* Text */}
              <div>
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary font-ui text-xs font-medium mb-6 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
                  Онлайн-запись открыта
                </div>
                <h1 className="font-heading text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.08] text-foreground">
                  Красота
                  <br />
                  начинается
                  <br />
                  с&nbsp;порядка
                </h1>
                <p className="font-body text-base md:text-lg text-muted-foreground mt-6 leading-relaxed max-w-lg">
                  Запишитесь онлайн к лучшим мастерам города. Личный кабинет, история визитов
                  и персональные рекомендации.
                </p>
                <div className="flex flex-wrap gap-3 mt-8">
                  <Button size="lg" onClick={() => navigate("/auth?tab=signup")}>
                    Записаться онлайн
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="lg" onClick={() => navigate("/auth")}>
                    Войти в кабинет
                  </Button>
                </div>
              </div>

              {/* Photo */}
              <div className="hidden lg:block">
                <div className="rounded-2xl overflow-hidden shadow-elevated">
                  <img
                    src={heroImg}
                    alt={`Интерьер салона красоты ${salon.name}`}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats pinned to bottom of hero viewport */}
        <div className="border-t border-border bg-card">
          <div className="max-w-7xl mx-auto px-6">
            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-border">
              {stats.map((s) => (
                <div key={s.label} className="py-8 md:py-10 text-center px-4">
                  <p className="font-heading text-3xl md:text-4xl font-bold text-foreground">{s.value}</p>
                  <p className="font-ui text-xs text-muted-foreground mt-1.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 md:py-28 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <p className="font-ui text-xs uppercase tracking-[0.2em] text-accent-pink font-semibold mb-3">Как это работает</p>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground">Запись за 4 шага</h2>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
            {steps.map((step, i) => (
              <div key={step.num} className="relative text-center group">
                {i < steps.length - 1 && (
                  <div className="hidden md:block absolute top-8 left-[60%] w-[80%] h-px border-t border-dashed border-border" />
                )}
                <div className="font-heading text-5xl font-bold text-accent-pink/20 mb-3">{step.num}</div>
                <h3 className="font-heading text-base font-semibold text-foreground">{step.title}</h3>
                <p className="font-body text-sm text-muted-foreground mt-2 leading-relaxed max-w-[220px] mx-auto">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="font-ui text-xs uppercase tracking-[0.2em] text-accent-pink font-semibold mb-3">Почему мы</p>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground">Всё для вашего удобства</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Zap, title: "Профессиональные мастера", desc: "12 опытных стилистов с сертификатами и любовью к деталям" },
              { icon: Calendar, title: "Удобная онлайн-запись", desc: "Выбирайте мастера, услугу и время — без звонков и ожидания" },
              { icon: Heart, title: "Персональный подход", desc: "Храним историю визитов и предпочтения для идеального результата" },
              { icon: Shield, title: "Безопасность и гигиена", desc: "Стерилизация инструментов, одноразовые материалы, чистота" },
              { icon: Star, title: "Гарантия качества", desc: "Бесплатная коррекция в течение 7 дней, если результат не устроил" },
              { icon: Clock, title: "Уважаем ваше время", desc: "Никаких очередей — приходите точно к назначенному времени" },
            ].map((f) => (
              <div key={f.title} className="glass rounded-2xl p-7 hover:shadow-elevated transition-all duration-300 group">
                <div className="h-11 w-11 rounded-xl bg-secondary flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                  <f.icon className="h-5 w-5 text-foreground" />
                </div>
                <h3 className="font-heading text-base font-semibold text-foreground">{f.title}</h3>
                <p className="font-body text-sm text-muted-foreground mt-2 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services with images */}
      <section className="py-20 md:py-28 bg-secondary/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="font-ui text-xs uppercase tracking-[0.2em] text-accent-pink font-semibold mb-3">Услуги</p>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground">Наши направления</h2>
            <p className="font-body text-muted-foreground mt-3 max-w-md mx-auto">Широкий спектр услуг для вашей красоты и ухода</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((s) => (
              <div
                key={s.name}
                className="group rounded-2xl overflow-hidden bg-card shadow-card hover:shadow-elevated transition-all duration-300 cursor-pointer"
                onClick={() => navigate("/auth?tab=signup")}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={s.img}
                    alt={s.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-heading text-sm font-semibold text-foreground">{s.name}</h3>
                  <p className="font-ui text-sm text-muted-foreground mt-1">{s.price}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews carousel */}
      <section className="py-20 md:py-28">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <p className="font-ui text-xs uppercase tracking-[0.2em] text-accent-pink font-semibold mb-3">Отзывы</p>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground">Что говорят клиенты</h2>
          </div>

          <div className="relative max-w-2xl mx-auto">
            <button
              onClick={prevReview}
              className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 md:-translate-x-14 z-10 h-10 w-10 rounded-full bg-card border border-border shadow-card flex items-center justify-center hover:shadow-elevated transition-all"
            >
              <ChevronLeft className="h-5 w-5 text-muted-foreground" />
            </button>
            <button
              onClick={nextReview}
              className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-4 md:translate-x-14 z-10 h-10 w-10 rounded-full bg-card border border-border shadow-card flex items-center justify-center hover:shadow-elevated transition-all"
            >
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            </button>

            <div className="glass rounded-2xl p-8 md:p-10 text-center min-h-[220px] flex flex-col justify-center">
              <Quote className="h-8 w-8 text-border mx-auto mb-5" />
              <p className="font-body text-base text-muted-foreground leading-relaxed mb-6 transition-all duration-300">
                {reviews[currentReview].text}
              </p>
              <div className="flex items-center justify-center gap-3">
                <span className="font-heading text-sm font-semibold text-foreground">{reviews[currentReview].name}</span>
                <span className="text-border">·</span>
                <div className="flex gap-0.5">
                  {[...Array(reviews[currentReview].rating)].map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-warning text-warning" />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-center gap-2 mt-6">
              {reviews.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentReview(i)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    i === currentReview ? "w-6 bg-accent-pink" : "w-2 bg-border"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 md:py-28 bg-primary">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="font-heading text-3xl md:text-4xl font-bold text-primary-foreground">Готовы записаться?</h2>
          <p className="font-body text-base mt-4 text-primary-foreground/70">
            Создайте аккаунт за 30 секунд и выберите удобное время для визита.
          </p>
          <div className="flex justify-center gap-3 mt-8">
            <Button
              size="lg"
              className="bg-background text-foreground hover:bg-background/90"
              onClick={() => navigate("/auth?tab=signup")}
            >
              Создать аккаунт
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <p className="font-ui text-xs text-muted-foreground">© 2026 {salon.name}. Салон красоты.</p>
          </div>
          <div className="flex items-center gap-5 text-xs text-muted-foreground font-ui">
            <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {salon.address} </span>
            <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {salon.phone}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
