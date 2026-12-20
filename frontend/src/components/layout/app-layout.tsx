import { CalendarCheck2 } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";

import { cn } from "@/lib/utils";

const navItems = [{ to: "/book", label: "Записаться" }];

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col text-[#172033]">
      <header className="px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full border border-white/90 bg-white/65 py-1.5 pl-2.5 pr-1.5 backdrop-blur">
          <Link
            to="/"
            className="flex items-center gap-2 text-[15px] font-extrabold tracking-[-0.01em] text-[#172033]"
          >
            <span className="grid size-7 place-items-center rounded-[10px] bg-white text-[#f97316] shadow-[0_4px_12px_rgba(15,23,42,0.08)]">
              <CalendarCheck2 className="size-4" />
            </span>
            <span>Calendar</span>
          </Link>
          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5",
                    isActive
                      ? "bg-white text-[#172033] shadow-[0_2px_8px_rgba(15,23,42,0.07)]"
                      : "text-[#64748b] hover:text-[#172033]",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="px-4 pb-5 pt-4 text-[11px] text-[#64748b] sm:px-6 sm:pb-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>Учебный проект: сервис бронирования звонков (Go + React).</span>
          <Link
            to="/owner"
            className="font-semibold text-[#475569] underline-offset-4 hover:text-[#ea580c] hover:underline"
          >
            Для владельца
          </Link>
        </div>
      </footer>
    </div>
  );
}
