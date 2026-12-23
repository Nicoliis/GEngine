/* Turns prose written in Markdown into safe HTML:
   paragraphs, # headings, - lists, > quotes, ---, *italic*, **bold**, line breaks with \ at the end,
   and [[document]] or [[document|words]] to open a document. */
(() => {
  const escape = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  Engine.escape = escape;

  /* nameOf(name) gives the visible name of a linked document, or null if it does not exist. */
  Engine.markup = (text, nameOf) => {
    const inline = (raw) => escape(raw)
      .replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (whole, name, words) => {
        const known = nameOf(name.trim());
        return known === null ? words ?? name : `<button type="button" class="link" data-read="${name.trim()}">${words ?? escape(known)}</button>`;
      })
      .replace(/\*\*(?=\S)(.+?)\*\*/gs, "<strong>$1</strong>")
      .replace(/\*(?=\S)(.+?)\*/gs, "<em>$1</em>")
      .replace(/( {2,}|\\)\n/g, "<br>");

    return text.trim().split(/\n\s*\n/).filter((block) => block.trim()).map((block) => {
      const lines = block.trim().split("\n");
      if (/^(-{3,}|\*{3,})$/.test(lines[0]) && lines.length === 1) return "<hr>";
      const heading = lines[0].match(/^(#{1,4})\s+(.*)$/);
      if (heading) {
        const tag = `h${Math.min(heading[1].length + 1, 5)}`;
        const rest = lines.slice(1).join("\n");
        return `<${tag}>${inline(heading[2])}</${tag}>${rest ? Engine.markup(rest, nameOf) : ""}`;
      }
      if (lines.every((line) => /^\s*[-*]\s+/.test(line)))
        return `<ul>${lines.map((line) => `<li>${inline(line.replace(/^\s*[-*]\s+/, ""))}</li>`).join("")}</ul>`;
      if (lines.every((line) => /^\s*>/.test(line)))
        return `<blockquote>${Engine.markup(lines.map((line) => line.replace(/^\s*>\s?/, "")).join("\n"), nameOf)}</blockquote>`;
      return `<p>${inline(block.trim())}</p>`;
    }).join("");
  };
})();
