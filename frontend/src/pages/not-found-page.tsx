import { Link } from "react-router-dom";

import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { softCardClass } from "@/lib/styles";

export function NotFoundPage() {
  return (
    <PageContainer className="flex min-h-[60vh] items-center justify-center">
      <div className={cn(softCardClass, "w-full max-w-lg px-6 py-12 text-center sm:px-10")}>
        <span className="mx-auto grid size-[92px] place-items-center rounded-full bg-gradient-to-br from-[#ffedd5] to-[#dbeafe] text-4xl font-extrabold tracking-tight text-[#ea580c] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.8)]">
          404
        </span>
        <h1 className="mt-5 text-[32px] font-extrabold leading-tight tracking-[-0.03em] text-[#172033]">
          Страница не найдена
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-[#64748b]">
          Кажется, этой страницы нет. Вернитесь на главную — там можно выбрать тип встречи и
          записаться.
        </p>
        <Button asChild className="mt-5">
          <Link to="/">На главную</Link>
        </Button>
      </div>
    </PageContainer>
  );
}
