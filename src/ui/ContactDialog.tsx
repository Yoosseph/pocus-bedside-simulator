/**
 * Contact: feedback, something that looks wrong, or a collaboration. The form posts to
 * `api/contact.ts`, a Vercel Function that holds the mail credentials; nothing here knows where
 * the message ends up. The `maxLength` values and the topics mirror LIMITS and TOPICS in that
 * file. The server is the one that enforces them.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { REGION_BY_ID } from '../anatomy/regions';
import { SCANS } from '../scans/registry';
import { getState } from '../state/store';
import { SOURCE_URL } from '../meta/project';
import { Icon } from './icons';

const CONTACT_ENDPOINT = '/api/contact';
const FALLBACK = 'The message could not be sent. Please try again.';

const TOPICS = [
  { id: 'feedback', label: 'Feedback' },
  { id: 'mistake', label: 'Something looks wrong' },
  { id: 'collaborate', label: 'Collaborate' },
  { id: 'expertise', label: 'POCUS expertise' },
  { id: 'other', label: 'Other' },
] as const;

type Status = 'idle' | 'sending' | 'sent';

/** What the reader was looking at, so a report of a mistake says where it is. */
function currentContext(): string {
  const s = getState();
  const where = s.region ? REGION_BY_ID[s.region].label : 'bedside view';
  return `${SCANS[s.scan].label} scan, ${where}, ${s.sex} patient`;
}

/** Top bar button and the dialog it opens. */
export function ContactButton() {
  const ref = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');

  // A sent form reopens blank; a half-written one keeps what was typed.
  useEffect(() => {
    const dialog = ref.current!;
    const onClose = () => {
      setError('');
      setStatus((s) => (s === 'sent' ? 'idle' : s));
    };
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('sending');
    setError('');
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: data.get('topic'),
          name: data.get('name'),
          email: data.get('email'),
          message: data.get('message'),
          website: data.get('website'),
          context: currentContext(),
          page: window.location.href,
        }),
      });
      // `vite dev` has no functions and answers with something that is not JSON; a fork
      // without the mail settings answers 503 with a reason.
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus('idle');
        setError(result.error ?? FALLBACK);
        return;
      }
      form.reset();
      setStatus('sent');
    } catch {
      setStatus('idle');
      setError(FALLBACK);
    }
  };

  return (
    <>
      <button type="button" className="nav-btn" onClick={() => ref.current?.showModal()}
        title="Feedback, a mistake you spotted, a collaboration, or POCUS expertise">
        <Icon name="mail" /> <span className="nav-label">Contact</span>
      </button>
      <dialog ref={ref} className="contact-dialog" aria-labelledby="contact-title"
        // keys typed here are not the simulator's shortcuts (Esc would also leave the region)
        onKeyDown={(e) => e.stopPropagation()}
        // a click on the backdrop closes it. The dialog's own padding is also the dialog element,
        // so the target alone can't tell them apart: check the click is outside its box.
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          // keyboard "clicks" (Enter/Space on a button) report 0,0: never treat those as outside
          if (!inside && (e.clientX !== 0 || e.clientY !== 0)) ref.current?.close();
        }}>
        <div className="contact-head">
          <h2 id="contact-title">Get in touch</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <p className="contact-intro">
          Feedback, something that looks clinically or anatomically wrong, or an idea to work on
          together. The physician behind the simulator is also open to POCUS teaching, consulting
          and clinical roles: choose POCUS expertise. The message goes straight to our inbox.
        </p>
        {status === 'sent' ? (
          <output className="contact-sent">
            Thank you. Your message is on its way, and we will reply to the address you gave.
          </output>
        ) : (
          <form className="contact-form" onSubmit={submit}>
            <fieldset className="contact-topics">
              <legend>About</legend>
              {TOPICS.map((t) => (
                <label key={t.id}>
                  <input type="radio" name="topic" value={t.id} defaultChecked={t.id === 'feedback'} />
                  <span>{t.label}</span>
                </label>
              ))}
            </fieldset>
            <label>
              <span>Name</span>
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
            <label>
              <span>Email</span>
              <input name="email" type="email" required maxLength={254} autoComplete="email" />
            </label>
            <label>
              <span>Message</span>
              <textarea name="message" required maxLength={4000} rows={6} />
            </label>
            {/* Off screen and out of the tab order: people never see it, bots fill it in, and the
                server drops anything that has it set. */}
            <div className="contact-trap" aria-hidden="true">
              <label>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            {error && <p className="contact-error" role="alert">{error}</p>}
            <button className="contact-submit" type="submit" disabled={status === 'sending'}>
              {status === 'sending' ? 'Sending…' : 'Send message'}
            </button>
          </form>
        )}
        <a className="contact-issue" href={`${SOURCE_URL}/issues`} target="_blank" rel="noopener noreferrer">
          Or open an issue on GitHub
        </a>
      </dialog>
    </>
  );
}
