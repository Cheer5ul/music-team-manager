# 🤝 06 — Передача контекста (для нового чата с Claude)

Начни новый чат фразой: **«Прочитай docs/ru/06-handoff.md и продолжай»**.

---

## 1. Где мы

- Ветка `phase0/step1-tests`. В `main` **не мержить**, пока владелец сам не решит.
- Продукт: TrackFlow — трекер для музыкантов (проекты, задачи, позже релизы и конвейер).
- Бэкенд: ASP.NET Core 10, EF Core + PostgreSQL. Фронт: React + Vite + TanStack Query + Tailwind, i18n ru/en.
- Тесты: `cd backend && dotnet test music-time-manager.sln` (xUnit + Testcontainers, нужен Docker). 42 зелёных.
- Фронт: `npm --prefix frontend run build`.

## 2. Что сделано (фаза 0 + UI)

- Регистрация → статус `Pending` → админ одобряет (`/admin`). Админ = `Admin:Username` из конфига при старте.
- Проекты (в коде `groups`): создание, инвайт-коды `XXXX-XXXX`, участники, удаление проекта владельцем.
- Изоляция: всё под `/groups/{groupId}/...`, чужим — 404 (фильтр `[GroupMember]` + фильтрация в репозиториях).
- Личные задачи: скрытый личный проект на пользователя (`GET /me/personal`), не виден в списке проектов.
- `GET /me/tasks` — задачи всех моих проектов. Аватарки в Postgres (`PUT /users/me/avatar`, ≤512 КБ, проверка по байтам).
- Безопасность: CSRF-заголовок `X-Requested-With` обязателен для изменяющих запросов, пароли ≥8, единая ошибка логина,
  rate limit на вход/вступление, Telegram-токены через `RandomNumberGenerator`.
- Старые задачи без проекта переносятся при старте в проект `Main` (`LegacyGroupMigration`).
- Фронт: «Мои задачи» (вкладки Все/Личные/Из проектов), календарь, страница проекта (Задачи/Участники/Настройки),
  настройки аккаунта (фото, логин, пароль, тема, язык, Telegram), подтверждение + «Вернуть» при «Готово»,
  свой выбор даты `frontend/src/date-picker.tsx`.

## 3. Локальный запуск без DEV-базы

```bash
docker run -d --name mtm-dev-pg -e POSTGRES_PASSWORD=devpass -e POSTGRES_DB=mtm -p 55432:5432 postgres:17-alpine
cd backend
ASPNETCORE_ENVIRONMENT=Local ASPNETCORE_URLS=https://localhost:7075 \
ConnectionStrings__MusicTimeManagerDbContext="Host=localhost;Port=55432;Database=mtm;Username=postgres;Password=devpass" \
JwtOptions__SecretKey=local-dev-only-secret-key-long-enough-for-hs256 JwtOptions__ExpiresHours=12 \
TelegramOptions__BotToken=123456:fake TelegramOptions__BotUsername=fake_bot Admin__Username=admin \
dotnet run --project music-time-manager.API --no-launch-profile
```

Фронт: `npm --prefix frontend run dev` → http://127.0.0.1:5173. Окружение `Local` не читает user secrets (там DEV-бот и DEV-база).

## 4. Что дальше (по приоритету)

0. **Онбординг-гайд для нового пользователя** (просьба владельца, делать первым):
   затемнение экрана, подсвечена одна кнопка, рядом подсказка «что это и зачем», «Далее / Пропустить».
   Шаги: Мои задачи → Новая задача → Личное/проект → Проекты (создать / вступить по коду) → Календарь → профиль и настройки.
   Показывать один раз: флаг на сервере (поле пользователя `OnboardingDoneAt`), не в localStorage — чтобы не повторялся на другом устройстве.
   Кнопка «Показать гайд снова» в настройках аккаунта. Без сторонних библиотек: свой компонент на framer-motion.
1. **Фаза 1 — релизы и конвейер** (главная фича, см. `04-roadmap.md`): Release → Tracks → этапы со сроками
   назад от даты релиза, экран релиза как в макете (обложка, этапы-кружки, треки с прогрессом, готовность).
2. Аватарка проекта в настройках проекта (бэкенд по образцу аватарок пользователей).
3. Заменить `datetime-local` в редактировании и пересоздании задачи на `DueDatePicker`.
4. Чат в проекте (позже; SignalR).
5. Шаг перед продом: бэкап Neon, проверить `__EFMigrationsHistory`, задать `Admin__Username` в Render.

## 5. Пожелания владельца

- Пишет по-русски, хочет **очень user-friendly** и красивый, но **не «ИИ-шный»** интерфейс (без фиолетовых градиентов и эмодзи).
- Любое необратимое или «случайное» действие — с подтверждением (выход, «Готово», удаление).
- Проверять всё в браузере и тестами перед тем, как говорить «готово».
