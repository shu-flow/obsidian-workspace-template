<%*
const parsed = window.moment(tp.file.title, "YYYY-MM-DD", true);
const m = parsed.isValid() ? parsed : window.moment();
const day = m.format("YYYY-MM-DD");
const prev = m.clone().subtract(1, "day").format("YYYY-MM-DD");
const next = m.clone().add(1, "day").format("YYYY-MM-DD");
const weekdayRu = m.clone().locale("ru").format("dddd, D MMMM");
const capWeekday = weekdayRu.charAt(0).toUpperCase() + weekdayRu.slice(1);
tR += `---\ntype: daily\ndate: ${day}\ncssclasses: [note-daily]\n---\n\n# ${capWeekday}\n[[04_Daily/${prev}|← Вчера]] [[00_Home|Главная]] [[04_Daily/${next}|Завтра →]]\n\n## Фокус дня\n\n## Задачи\n\n## Заметки дня\n\n## Итог вечера\n- **Главное за день:** \n- **На завтра:** \n`;
-%>
