import type { ResumeDoc } from '../types/pack';

const PAGE_HEIGHT_PT = 792;
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const withLinks = (text: string) =>
  escape(text).replace(/\b(?:github\.com\/[\w./-]+\w|[\w-]+\.(?:vercel\.app|pages\.dev))/g, (url) => `<a href="https://${url}">${url}</a>`);

/** Fixes small slips, so an email never sticks to the link beside it. */
export const tidyContact = (line: string) =>
  line.split('|').map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ')
    .replace(/\bGMT\s*(\d{1,2})\s*\+/i, 'GMT+$1')
    .replace(/\+63\s*(\d{3})\s*(\d{3})\s*(\d{4})\b/, '+63 $1 $2 $3');

// No flex or position in here: both can change the order in which a PDF reader or an ATS reads the text.
const CSS = `@page{size:8.5in 11in;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#fff}
.r{width:612pt;padding:42pt 52.8pt 38.4pt;font:10pt/13pt Helvetica,Arial,"Liberation Sans",sans-serif;color:#1f1f1f}
.r a{color:inherit;text-decoration:none;white-space:nowrap}.r h1{font-size:19pt;line-height:23pt;margin:0}.r .t{font-weight:700;font-size:12pt;line-height:16pt;color:#2F5D50}
.r .c{font-size:9pt;color:#555}.r h2{font-size:11.5pt;line-height:14pt;color:#2F5D50;margin:7pt 0 3pt;padding-bottom:1pt;border-bottom:.6pt solid #bbb}
.r p{margin:0}.r .j{padding-top:3pt}.r .j.d{text-align-last:justify}.r .j>*{display:inline-block;text-align-last:left}.r .j .w{color:#555;font-size:9.5pt}
.r ul{margin:0;padding:0;list-style:none}.r li{padding-left:12pt;text-indent:-10pt;margin-bottom:1pt}.r li:before{content:"\\2022";display:inline-block;width:10pt;text-indent:0}`;

export function resumeHtml(doc: ResumeDoc, contact: string, fileName: string): string {
  const heading = (text: string) => `<h2>${escape(text)}</h2>`;
  const sections = doc.sections.map((section) => heading(section.title) + section.entries.map((entry) =>
    `<div class="j${entry.date ? ' d' : ''}"><span><b>${escape(entry.title)}</b> | ${escape(entry.what)}</span>${entry.date ? ` <span class="w">${escape(entry.date)}</span>` : ''}</div>`
    + `<ul>${entry.bullets.map((line) => `<li>${withLinks(line)}</li>`).join('')}</ul>`).join('')).join('');
  // Browsers use the page title as the PDF's file name.
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${escape(fileName.replace(/\.pdf$/i, ''))}</title><style>${CSS}</style><body><div class="r">`
    + `<h1>${escape(doc.name)}</h1><div class="t">${escape(doc.title)}</div><div class="c">${withLinks(tidyContact(contact))}</div>`
    + heading('Summary') + `<p>${escape(doc.summary)}</p>`
    + heading('Skills') + doc.skills.map((s) => `<p><b>${escape(s.label)}:</b> ${escape(s.text)}</p>`).join('')
    + sections + heading('Education and awards')
    + `<p><b>${escape(doc.education.degree)}</b>, ${escape(doc.education.school)}</p><p>${escape(doc.education.award)}</p></div></body></html>`;
}

/** How tall the resume really is, in this browser and with your contact details. */
export function fitsOnePage(frame: HTMLIFrameElement): boolean {
  const page = frame.contentDocument?.querySelector('.r');
  return Boolean(page) && page!.getBoundingClientRect().height * 0.75 <= PAGE_HEIGHT_PT;
}

/** Opens the resume in its own tab and starts printing. Returns false when the browser blocked the tab. */
export function printResume(html: string): boolean {
  const tab = window.open('', '_blank');
  if (!tab) return false;
  tab.document.open();
  tab.document.write(html);
  tab.document.close();
  tab.setTimeout(() => {
    tab.focus();
    tab.print();
  }, 300);
  return true;
}
