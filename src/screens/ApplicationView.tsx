import { useEffect, useMemo, useRef, useState } from 'react';
import type { ApplicationPack } from '../types/pack';
import type { TargetItem } from '../types/rankup';
import { siteGroup } from '../utils/jobs';
import { fitsOnePage, printResume, resumeHtml } from '../utils/resume';

const LINK_SPOT = '[resume link]';
const APPLY_POINTS = 20;
// A letter page on screen, in pixels.
const PAGE = { width: 816, height: 1056 };

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone('Copied');
    } catch {
      setDone('Select the text to copy it');
    }
    window.setTimeout(() => setDone(''), 2000);
  }
  return <button type="button" className="btn btn-alt" onClick={() => void copy()}>{done || label}</button>;
}

function ContactForm({ value, busy, onSave }: { value: string; busy: boolean; onSave: (line: string) => void }) {
  const [line, setLine] = useState(value);
  return (
    <form className="pack-part" onSubmit={(e) => { e.preventDefault(); onSave(line.trim()); }}>
      <h4>Contact line for your resume</h4>
      <p id="contact-help"><strong>Things you can add:</strong> location and time zone, phone number, email, portfolio, GitHub, LinkedIn</p>
      <textarea className="contact-line" rows={3} value={line} onChange={(e) => setLine(e.target.value.replace(/\n/g, ' '))} maxLength={200} aria-label="Contact line for your resume" aria-describedby="contact-help" placeholder="Philippines (GMT+8) | +63 9XX XXX XXXX | you@email.com | yoursite.com | github.com/you" required />
      <p className="fine">Only this app uses it. It is never sent to the AI.</p>
      <button type="submit" className="btn" disabled={busy || line.trim().length < 5}>Save contact line</button>
    </form>
  );
}

export function ApplicationView({ job, pack, contact, busy, onContact, onSave }: {
  job: TargetItem;
  pack: ApplicationPack;
  contact: string;
  busy: boolean;
  onContact: (line: string) => void;
  onSave: (pack: ApplicationPack) => void;
}) {
  const [message, setMessage] = useState(pack.message);
  const [answers, setAnswers] = useState(pack.answers);
  const [link, setLink] = useState('');
  const [editContact, setEditContact] = useState(false);
  const [fits, setFits] = useState<boolean | null>(null);
  const [blocked, setBlocked] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const html = useMemo(() => resumeHtml(pack.resume, contact, pack.fileName), [pack, contact]);
  const site = siteGroup(job);

  useEffect(() => {
    setMessage(pack.message);
    setAnswers(pack.answers);
  }, [pack]);

  // Shrink the page so all of it shows, on a phone too.
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PAGE.width));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [contact, editContact]);

  const save = () => onSave({ ...pack, message, answers });
  const needsLink = message.includes(LINK_SPOT);
  const blanks = [...new Set(message.match(/\[your [^\]]+\]/g) ?? [])];
  const finalMessage = link.trim() ? message.split(LINK_SPOT).join(link.trim()) : message;

  if (!contact || editContact) {
    return <ContactForm value={contact} busy={busy} onSave={(line) => { onContact(line); setEditContact(false); }} />;
  }

  return (
    <div className="pack">
      <section className="pack-part">
        <h4>1. Resume</h4>
        <div className="resume-frame" ref={box} style={{ height: PAGE.height * scale }}>
          <iframe ref={frame} style={{ width: PAGE.width, height: PAGE.height, transform: `scale(${scale})` }} title={`Resume for ${job.role}`} srcDoc={html} onLoad={() => frame.current && setFits(fitsOnePage(frame.current))} />
        </div>
        {fits === false && <p className="warning"><strong>This is longer than one page,</strong> so it can't be saved. Shorten your contact line.</p>}
        {blocked && <p className="warning">Your browser blocked the new tab. Allow pop-ups for Rankup, then try again.</p>}
        <div className="actions">
          <button type="button" className="btn" disabled={!fits} onClick={() => setBlocked(!printResume(html))}>Save as PDF</button>
          <CopyButton text={pack.fileName} label="Copy file name" />
          <button type="button" className="link" onClick={() => setEditContact(true)}>Change contact line</button>
        </div>
        <p className="fine">In the print window, choose <b>Save as PDF</b>. File name: {pack.fileName}</p>
      </section>

      <section className="pack-part">
        <h4>2. Message</h4>
        {pack.subject && (
          <div className="copy-line">
            <span><b>Subject:</b> {pack.subject}</span>
            <CopyButton text={pack.subject} />
          </div>
        )}
        <textarea aria-label="Message" rows={11} value={message} onChange={(e) => setMessage(e.target.value)} onBlur={save} />
        {needsLink && (
          <label>
            Resume link
            <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Upload the PDF to Google Drive, share it as view only, and paste the link" />
          </label>
        )}
        {blanks.length > 0 && <p className="check-note">Fill in {blanks.join(' and ')} in the message first.</p>}
        <div className="actions">
          {blanks.length > 0 ? <button type="button" className="btn btn-alt" disabled>Fill in the blanks first</button> : needsLink && !link.trim() ? <button type="button" className="btn btn-alt" disabled>Add the resume link first</button> : <CopyButton text={finalMessage} label="Copy message" />}
        </div>
      </section>

      {answers.length > 0 && (
        <section className="pack-part">
          <h4>3. What the post asks for</h4>
          {answers.map((item, i) => (
            <div key={item.ask} className="answer">
              <p><b>{item.ask}</b></p>
              {item.kind === 'check' && <p className="check-note">{item.byAi ? 'AI wrote this. Check it before you send it.' : 'Check this before you send it.'}</p>}
              {item.note && <p className="warning"><strong>Only you see this:</strong> {item.note}</p>}
              {item.kind === 'todo' && <p className="fine">You need to do this one.</p>}
              {item.kind === 'todo' ? <p className="kept-lines">{item.answer}</p> : item.inMessage ? <p className="fine">Already in your message above.</p> : (
                <>
                  <textarea aria-label={`Answer to: ${item.ask}`} rows={3} value={item.answer} onChange={(e) => setAnswers(answers.map((a, n) => (n === i ? { ...a, answer: e.target.value } : a)))} onBlur={save} />
                  <CopyButton text={item.answer} />
                </>
              )}
            </div>
          ))}
        </section>
      )}

      <section className="pack-part">
        <h4>Before you send it</h4>
        <ul>
          <li>Read the resume and message once from top to bottom.</li>
          {site === 'OnlineJobs.ph' && <li>Suggested apply points: {APPLY_POINTS}.</li>}
          {pack.missing.length > 0 && <li>Not on your resume, so be ready to answer honestly: {pack.missing.join(', ')}.</li>}
        </ul>
      </section>
    </div>
  );
}
