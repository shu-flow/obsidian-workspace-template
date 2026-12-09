<%*
const parsed = window.moment(tp.file.title, "YYYY-MM-DD", true);
const m = parsed.isValid() ? parsed : window.moment();
const day = m.format("YYYY-MM-DD");
tR += `---\ntype: daily\ndate: ${day}\ncssclasses: [note-daily]\n---\n## Tasks\n\n### Extra\n\n## Notes\n`;
-%>
