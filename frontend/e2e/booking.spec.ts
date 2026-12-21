import { expect, test } from "@playwright/test";

test("владелец создаёт тип встречи, гость бронирует слот с темой, второй гость получает конфликт и бронирует без темы", async ({
  browser,
}) => {
  const ownerContext = await browser.newContext();
  const guest1Context = await browser.newContext();
  const guest2Context = await browser.newContext();

  const ownerPage = await ownerContext.newPage();
  const guest1 = await guest1Context.newPage();
  const guest2 = await guest2Context.newPage();

  // Владелец создаёт тип встречи.
  await ownerPage.goto("/owner");
  await ownerPage.getByLabel("Идентификатор").fill("intro-e2e");
  await ownerPage.getByLabel("Название").fill("Знакомство E2E");
  await ownerPage.getByLabel("Описание").fill("Короткий созвон для E2E");
  await ownerPage.getByLabel("Длительность (минуты)").fill("30");
  await ownerPage.getByRole("button", { name: "Создать тип встречи" }).click();
  await expect(ownerPage.getByText("id: intro-e2e")).toBeVisible();

  // Первый гость выбирает тип, видит календарь и слоты.
  await guest1.goto("/book");
  await guest1.getByRole("button", { name: /Знакомство E2E/ }).click();

  const availableSlot = guest1.getByRole("button", { name: /^\d{2}:\d{2}–\d{2}:\d{2}$/ }).first();
  await expect(availableSlot).toBeVisible();
  const slotLabel = await availableSlot.getAttribute("aria-label");
  expect(slotLabel).toMatch(/^\d{2}:\d{2}–\d{2}:\d{2}$/);

  // Запоминаем выбранный день, чтобы второй гость попал в тот же слот.
  const pressedLabels = await guest1
    .locator('button[aria-pressed="true"]')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label")));
  const selectedDay = pressedLabels
    .find((label) => label && /^\d{4}-\d{2}-\d{2}:/.test(label))
    ?.split(":")[0];
  expect(selectedDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await availableSlot.click();
  await guest1.getByLabel("Имя").fill("Анна");
  await guest1.getByLabel("Email").fill("anna@example.com");
  await guest1.getByLabel("Тема встречи").fill("Обсудить проект");

  // Второй гость заранее открывает тот же слот (пока он ещё доступен).
  await guest2.goto("/book");
  await guest2.getByRole("button", { name: /Знакомство E2E/ }).click();
  await guest2.getByRole("button", { name: new RegExp(`^${selectedDay}:`) }).click();
  const staleSlot = guest2.getByRole("button", { name: slotLabel!, exact: true });
  await expect(staleSlot).toBeEnabled();
  await staleSlot.click();
  await guest2.getByLabel("Имя").fill("Борис");
  await guest2.getByLabel("Email").fill("boris@example.com");

  // Первый гость успешно бронирует слот и видит подтверждение.
  await guest1.getByRole("button", { name: "Записаться" }).click();
  await expect(guest1.getByRole("heading", { name: "Вы записаны" })).toBeVisible();
  await expect(guest1.getByText(/Тип встречи:/)).toContainText("Знакомство E2E");
  await expect(guest1.getByText(/Анна \(anna@example.com\)/)).toBeVisible();
  await expect(guest1.getByText(/Тема встречи:/)).toHaveText("Тема встречи: Обсудить проект");

  // Бронь с темой появляется на странице владельца.
  await ownerPage.goto("/owner");
  await expect(ownerPage.getByText("Гость: Анна (anna@example.com)")).toBeVisible();
  await expect(ownerPage.getByText("Тема встречи: Обсудить проект")).toBeVisible();
  await expect(ownerPage.getByText("Гость: Борис (boris@example.com)")).toHaveCount(0);

  // Второй гость пытается занять тот же слот и получает понятный конфликт.
  await guest2.getByRole("button", { name: "Записаться" }).click();
  await expect(guest2.getByRole("alert")).toContainText(
    "Это время уже занято. Выберите другой слот.",
  );
  await expect(
    guest2.getByRole("button", { name: `${slotLabel}, занято`, exact: true }),
  ).toBeDisabled();

  // После конфликта второй гость бронирует другой свободный слот без темы.
  const dayButtons = guest2.getByRole("button", { name: /^\d{4}-\d{2}-\d{2}:/ });
  const otherDayLabels: string[] = [];
  for (let i = 0; i < (await dayButtons.count()); i += 1) {
    const label = await dayButtons.nth(i).getAttribute("aria-label");
    if (label && !label.startsWith(`${selectedDay}:`)) {
      otherDayLabels.push(label);
    }
  }
  expect(otherDayLabels.length).toBeGreaterThan(0);

  // Пропускаем дни без свободных слотов (например, сегодняшний день после рабочих часов).
  let anotherSlotLabel: string | null = null;
  for (const label of otherDayLabels) {
    await guest2.getByRole("button", { name: label, exact: true }).click();
    const firstSlot = guest2.getByRole("button", { name: /^\d{2}:\d{2}–\d{2}:\d{2}$/ }).first();
    if ((await firstSlot.count()) === 0) {
      continue;
    }
    anotherSlotLabel = await firstSlot.getAttribute("aria-label");
    if (anotherSlotLabel) {
      break;
    }
  }
  expect(anotherSlotLabel).toBeTruthy();
  const anotherSlot = guest2.getByRole("button", { name: anotherSlotLabel!, exact: true });
  await expect(anotherSlot).toBeVisible();
  await anotherSlot.click();
  await guest2.getByLabel("Имя").fill("Борис");
  await guest2.getByLabel("Email").fill("boris@example.com");
  await guest2.getByRole("button", { name: "Записаться" }).click();
  await expect(guest2.getByRole("heading", { name: "Вы записаны" })).toBeVisible();
  await expect(guest2.getByText(/Тема встречи:/)).toHaveCount(0);

  // Владелец видит тему только у брони, где она указана.
  await ownerPage.goto("/owner");
  await expect(ownerPage.getByText("Гость: Анна (anna@example.com)")).toBeVisible();
  await expect(ownerPage.getByText("Гость: Борис (boris@example.com)")).toBeVisible();
  await expect(ownerPage.getByText("Тема встречи: Обсудить проект")).toBeVisible();
  await expect(ownerPage.getByText(/Тема встречи:/)).toHaveCount(1);

  await Promise.all([ownerContext.close(), guest1Context.close(), guest2Context.close()]);
});
