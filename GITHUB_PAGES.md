# Публикация на GitHub Pages

Курс готов к публикации как статический сайт. Workflow уже лежит в
`.github/workflows/pages.yml` и при каждом push в `main` сам собирает и деплоит сайт.

## Что публикуется

Только разрешённые файлы: `index.html`, `css/`, `js/`, `content/`, `icons/`,
`manifest.webmanifest`, `sw.js`. Приватное (`.omo/`, `qa/`, `serve.py`, `LINK.txt`)
**не** попадает в артефакт — workflow падает, если что-то из этого просочится.

## Один раз: создать репозиторий и запушить

1. На github.com создайте **публичный** репозиторий, например `python-course`
   (пустой, без README/gitignore).
2. На ПК в папке курса выполните:

```bash
cd /mnt/c/Users/Ruslan/Desktop/Python/course
git init
git add -A
git commit -m "Python course: initial"
git branch -M main
git remote add origin https://github.com/<ВАШ_ЛОГИН>/python-course.git
git push -u origin main
```

3. Pages включается автоматически: workflow вызывает `actions/configure-pages@v5`
   с `enablement: true`. Если настройки репозитория это запрещают, один раз вручную:
   **Settings → Pages → Source = GitHub Actions**.

Сайт будет доступен по адресу:

```
https://<ВАШ_ЛОГИН>.github.io/python-course/
```

## Как обновляется

1. Меняете файл курса (локально).
2. `git add -A && git commit -m "..." && git push`.
3. Workflow деплоит; на телефоне после перезагрузки страницы — уже новое
   (service worker работает network-first: онлайн всегда свежее, офлайн — из кэша).

ПК после деплоя держать включённым **не нужно**.

## Вариант «сделай за меня»

Если хотите, чтобы я создал репозиторий, запушил и включил Pages за вас, нужен
fine-grained Personal Access Token с правами: **Contents: read/write**, **Workflows:
read/write**, **Pages: read/write**, **Metadata: read**, срок — минимальный.
Пришлите его — я всё сделаю и напомню отозвать токен. Токен — это секрет: после
настройки сразу отзовите его в настройках GitHub.
