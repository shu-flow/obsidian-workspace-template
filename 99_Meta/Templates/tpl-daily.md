<%*
const parsed = window.moment(tp.file.title, "YYYY-MM-DD", true);
const m = parsed.isValid() ? parsed : window.moment();
const day = m.format("YYYY-MM-DD");
const weekdayEn = m.clone().locale("en").format("dddd, D MMMM");
const capWeekday = weekdayEn.charAt(0).toUpperCase() + weekdayEn.slice(1);
tR += `---\ntype: daily\ndate: ${day}\ncssclasses: [note-daily]\n---\n\n# ${capWeekday}\n\n## Tasks\n\n### Extra\n\n## Notes\n`;
-%>
