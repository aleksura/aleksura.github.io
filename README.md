# ALEKSURA — официальный сайт (готовые исходники)
Русский адаптивный сайт без сторонних библиотек, трекеров, рекламных вставок, платных API или внешних шрифтов. Оригинальный прозрачный знак ALEKSURA из Classic 9.3.2. SVG-иллюстрации — самостоятельные схемы интерфейсов, не скриншоты. Светлая/тёмная тема, reduced motion, клавиатурная навигация, фильтр загрузок, копирование SHA-256, история версий, FAQ.

**Зеркало опубликовано: https://aleksura.github.io/. Основной Cloudflare Pages и публичные файлы релизов пока не подключены.**
APK/EXE, исходники приложения, ключи подписи и личные ссылки не входят в этот архив. Каталог содержит пять проверенных локальных файлов с точными размерами и SHA-256, но пустыми публичными URL. Это не заявление о доступности на устройствах. Перед выпуском убедитесь, что права на распространение всех библиотек/ресурсов соблюдены, подпись APK соответствует редакции, а релиз готов к публичному распространению. Classic 9.3.2/9.3.3 и экспериментальная JA 1.0.14 имеют один сертификат подписи с DN Android Debug. APK 9.3.3 прошёл проверку v2/v3 и сохраняет сертификат 9.3.2. Это не доказательство запуска на устройстве; перед публичной публикацией проверьте выбранную политику подписи и совместимость обновления. Не передавайте ключ подписи. Windows Update16 — обновление существующей установки, не полный Setup.

## 1. Публикация: 0 грн только на Free
1. Войдите в свой GitHub. Включите 2FA. Создайте новый **публичный репозиторий**, например aleksura-site. Публичным будет исключительно исходный код сайта — не весь компьютер, не исходники Android/Windows, не ключи.
2. Загрузите содержимое этого каталога в ветку main, включая скрытый каталог .github/workflows, src, functions, shared, data, tools, tests, package.json и собранный dist. Не добавляйте APK/EXE в Git-репозиторий. В data/site.json для первой настройки укажите ownerRepo = фактическое имя-владельца/aleksura-site. URL пока оставьте пустыми.
3. Cloudflare Dashboard (Free): Workers & Pages → Create → Pages → Connect to Git / Import an existing Git repository. Выберите только этот репозиторий, production branch main, framework preset None, build command **node tools/build.mjs**, build output directory **dist**, root directory — корень репозитория. Node 22 рекомендован. Не подключайте Workers Paid, платный домен, балансировщик или R2. Pages выдаст реальный адрес https://<проект>.pages.dev/; название заранее не гарантируется.
4. GitHub → Settings → Pages → Build and deployment → Source: GitHub Actions. Включите готовый workflow Deploy public mirror (Actions → Run workflow). Фактический адрес зеркала покажет GitHub Pages; обычно https://<владелец>.github.io/<репозиторий>/. GitHub Pages получает только dist, никаких функций или секретов.
5. В data/site.json заполните действительные primaryUrl и mirrorUrl с завершающим /. Коммит запустит обновление обеих страниц. Проверьте оба адреса с телефона и ПК. В России доступность зависит от сети: два независимых хостинга страниц, но GitHub Releases остаётся общим источником файлов. Гарантии доступа/скачивания нет.

Cloudflare Free: отдельный статический файл ≤25 МиБ, до 500 сборок в месяц (проверяйте текущие лимиты). Free Functions/Workers — общий суточный лимит запросов 100 000 на аккаунт, ограничения CPU и подзапросов; здесь Functions только для /admin. При превышении лимита функций выбирайте fail closed, не переходите на платный тариф автоматически. GitHub Free Pages — публичный репозиторий, сайт до 1 ГиБ, мягкие лимиты трафика и сборок. GitHub Releases — отдельные бинарники, один файл менее 2 ГиБ. 
- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/functions/pricing/
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases

## 2. Настоящая защищённая панель владельца
Основной сайт: /admin/. По умолчанию 503, пока параметры не настроены. Реальная серверная OAuth-авторизация, не клиентская форма пароля. Зеркало не принимает изменения, направляет на основной сайт. Без настройки OAuth можно пользоваться штатным авторизованным GitHub Releases и редактировать каталог через GitHub.

1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App. Application name: ALEKSURA Site Admin, Homepage URL: реальный HTTPS адрес Cloudflare; Authorization callback URL: https://<точный-проект>.pages.dev/admin/callback. Получите Client ID и создайте Client Secret. OAuth запрашивает только read:user, не разрешение записи.
2. Найдите числовой GitHub account ID владельца, не ник. Например, официальный публичный API https://api.github.com/users/<ваш-логин>, сверьте профиль и поле id. Разрешён только этот ID.
3. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. Только репозиторий сайта, права Contents Read and write для файла каталога, разумный срок действия. Другие права не выдавайте. Токен не должен попасть в чат, скриншот или репозиторий.
4. Создайте криптографически случайный секрет сессии, например локально openssl rand -base64 48. Установите параметры только в Cloudflare Pages project → Settings → Variables and Secrets → Production (не Preview и не зеркало):

| Имя | Значение |
| --- | --- |
| PRIMARY_ORIGIN | точный https://…pages.dev без завершающего / |
| GITHUB_CLIENT_ID | Client ID OAuth App |
| GITHUB_CLIENT_SECRET | OAuth Secret (encrypted secret) |
| SESSION_SECRET | случайный ≥43 символа (encrypted secret) |
| ALLOWED_GITHUB_ID | числовой ID владельца |
| SITE_REPO | точное владелец/репозиторий |
| REPO_WRITE_TOKEN | ограниченный fine-grained PAT (encrypted secret) |

5. Выполните Production redeploy, откройте /admin/ только на основном HTTPS-адресе. При входе GitHub проверяет account ID; другой владелец, домен, недействительная сессия или отсутствие конфига запрещают запись. OAuth токен не хранится в cookie или JS. Подписанные cookies HttpOnly/Secure/SameSite=Lax, state 5 минут, сессия 15 минут, проверка Origin+CSRF. GitHub one-use authorization code ограничивает повтор callback. Смена SESSION_SECRET отзывает старые сессии, logout очищает cookie текущего устройства.
6. Каталог редактируется в реальной JSON-форме. Сохранение делает коммит только data/site.json в main с текущим Git SHA. Не допускаются произвольный путь, неизвестные поля и ссылки на чужие репозитории. Публичная ссылка допустима только после GitHub API-проверки имени, uploaded, размера, SHA-256 и URL; draft отвергается. До 20 различных тегов за save (ограничение запросов). После коммита отдельно проверьте обе сборки. Сохранение не означает, что деплой завершился.
7. Ошибка OAuth/GitHub, отсутствие секрета или квота не разрешают запись. Зеркало не может публиковать. При компрометации немедленно отзовите PAT, измените OAuth secret и SESSION_SECRET, проверьте Git commits/deployments.

Официальная документация:
- https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app
- https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/functions/routing/
- https://docs.github.com/en/rest/releases/assets

## 3. Публикация APK / EXE
1. Проверьте точный финальный файл, подпись и права. Сохраните оригинал. PowerShell: Get-FileHash -Algorithm SHA256 "ПУТЬ К ФАЙЛУ", размер (Get-Item "ПУТЬ").Length.
2. GitHub репозиторий → Releases → Draft a new release. Создайте уникальный тег, название, описание; приложите нужный APK или EXE, не ключ/пароль/личные файлы. Опубликуйте только после проверки. Release должен быть публичным, не draft.
3. Возьмите фактический browser_download_url: строго https://github.com/<owner>/<repo>/releases/download/<tag>/<filename>, без токенов и параметров. В /admin/ укажите точные filename, bytes, sha256, version, build, notes и URL. Пустой URL означает «не опубликовано». Если GitHub не предоставляет SHA-256, панель не активирует ссылку: дождитесь digest, сверьте байты и повторите. 
4. Коммит каталога обновляет два хостинга. Проверьте оба адреса, нажмите Скачать и сопоставьте SHA-256 скачанного файла. Если GitHub недоступен, зеркало страниц не гарантирует независимое скачивание файлов; второе файловое зеркало можно обсудить отдельно в рамках бесплатных сервисов.

## 4. Локальная проверка и обслуживание
Node 22+, без npm install: node --test tests/*.test.mjs ; node tools/build.mjs. Тесты используют только mock GitHub API, синтетические секреты, никаких аккаунтов/сетевых изменений. Готовый статический сайт в dist, серверная часть в functions/admin/[[path]].js. При изменении данных используйте каталог data/site.json и не редактируйте сгенерированный HTML вручную. Для ежемесячной проверки: срок токена, целостность APK, два статуса деплоя, бесплатные квоты. При необходимости отзовите старый токен и задайте новый только в Production Cloudflare secrets.

Реальная OAuth сессия, Cloudflare и GitHub deployment требуют подключения владельца и проверки после настройки.
