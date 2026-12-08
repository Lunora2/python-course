# Контракт курса

## content/manifest.json

```json
{
  "title": "string",
  "version": 1,
  "language": "ru",
  "modules": [
    { "id": "m0", "title": "string", "lessons": ["m0/m0-l1.json"] }
  ]
}
```

Путь `lessons[i]` — относительно каталога `content/`. В маршруте используется `module.id` (`#/m0`).

## Файл урока `content/<m>/<lesson>.json`

```json
{
  "id": "m1-l1",
  "title": "string",
  "theoryHtml": "<h2>...</h2><p>...</p><pre><code>...</code></pre>",
  "examples": [
    { "id": "m1-x1", "title": "string", "code": "print(1+1)", "note": "string" }
  ],
  "exercises": [
    {
      "id": "m1-e1",
      "prompt": "<p>Что нужно сделать</p>",
      "starterCode": "# ваш код\n",
      "checkType": "stdout",
      "expected": "2",
      "tests": "",
      "reference": "print(1+1)",
      "explanation": "Почему так"
    }
  ]
}
```

- `checkType: "stdout"` — сравнивается нормализованный stdout (без хвостовых пробелов/пустых строк) с `expected`.
- `checkType: "tests"` — выполняется `starterCode`/код пользователя, затем `tests` в том же пространстве имён; проход = отсутствие исключения. `expected` игнорируется.
- `reference` — эталонное решение (показывается по кнопке).
- `explanation` — пояснение к эталону.

## JS-контракт (глобальные объекты)

```js
window.CourseRuntime = {
  ready: boolean,
  load(): Promise<void>,                 // ленивая загрузка Pyodide
  run(code): Promise<{stdout, stderr, error, result}>,
  check(exercise, code): Promise<{pass: boolean, detail: string}>,
  reset(): void
};
window.CourseUI = {
  mount(): Promise<void>,                // загрузка manifest + первичный рендер
  renderLesson(lesson): void,
  markProgress(key, value): void
};
```

Порядок подключения скриптов: `js/pyodide-runner.js` → `js/exercise-checker.js` → `js/app.js`.
