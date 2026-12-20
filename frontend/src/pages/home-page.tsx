import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";

const highlights = [
  "Типы встреч с разной длительностью, слоты с 09:00 до 18:00 по Москве",
  "Проверка конфликта при бронировании — одна встреча на слот",
  "Запись на 14 дней вперёд и предстоящие записи в разделе владельца",
];

export function HomePage() {
  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-[#dbe8ff] via-[#f3f6ff] to-[#ffe5d1]">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-white" />
      <section className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
        <div className="max-w-2xl">
          <span className="inline-flex rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-orange-600 shadow-sm ring-1 ring-orange-200 backdrop-blur">
            БЫСТРАЯ ЗАПИСЬ НА ЗВОНОК
          </span>
          <h1 className="mt-6 text-5xl font-bold tracking-tight text-slate-950 sm:text-6xl">
            Calendar
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
            Один экран, понятные слоты, быстрая бронь. Выберите время и запишитесь на звонок без
            лишних шагов.
          </p>
          <Button asChild size="lg" className="mt-8 h-11 rounded-full px-6">
            <Link to="/book">
              Записаться
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <aside className="rounded-3xl border border-white/95 bg-white/95 p-8 shadow-[0_14px_40px_rgba(30,64,175,0.08)] backdrop-blur-sm">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Что доступно прямо сейчас
          </h2>
          <ul className="mt-5 list-disc space-y-3 pl-5 text-[15px] leading-relaxed text-slate-600 marker:text-orange-400">
            {highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </aside>
      </section>
    </div>
  );
}
