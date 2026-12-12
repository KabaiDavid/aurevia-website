import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { services } from '../content/services';
import { site } from '../content/site';
import { scrollToTarget } from '../motion/scroll';
import { Button } from './Button';
import { TransitionLink } from './TransitionLink';
import styles from './ContactForm.module.css';

type Field = 'name' | 'email' | 'company' | 'message';
type Errors = Partial<Record<Field, string>>;

interface Values {
  name: string;
  email: string;
  company: string;
  services: string[];
  message: string;
  /** Honeypot — invisible to people, irresistible to bots. */
  website: string;
}

const EMPTY: Values = { name: '', email: '', company: '', services: [], message: '', website: '' };
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)+$/;
const ORDER: Field[] = ['name', 'email', 'company', 'message'];

/** The same rules the server applies, so most mistakes are caught before sending. */
function validate(v: Values): Errors {
  const e: Errors = {};
  const name = v.name.trim();
  const email = v.email.trim();
  if (name.length < 2) e.name = 'Please tell us your name.';
  else if (name.length > 120) e.name = 'Please keep your name under 120 characters.';
  if (!email) e.email = 'Please enter your email address.';
  else if (email.length > 254 || !EMAIL_RE.test(email)) e.email = 'Please enter a valid email address.';
  if (v.company.trim().length > 160) e.company = 'Please keep this under 160 characters.';
  if (v.message.trim().length < 10) e.message = 'Please write a sentence or two about your project.';
  else if (v.message.trim().length > 5000) e.message = 'Please keep your message under 5000 characters.';
  return e;
}

interface ApiResponse {
  ok?: boolean;
  id?: string;
  error?: string;
  message?: string;
  fields?: Errors;
}

function failureMessage(status: number, data: ApiResponse | null): string {
  const fallback = site.email ? ` You can also write to ${site.email}.` : '';
  if (data?.error === 'not_configured' || status === 404 || status === 405) {
    return `The contact service is not connected yet, so your message could not be sent.${fallback || ' Please try again later.'}`;
  }
  if (data?.message) return `${data.message}${status >= 500 ? fallback : ''}`;
  return `Something went wrong while sending. Please try again.${fallback}`;
}

export function ContactForm() {
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [notice, setNotice] = useState('');
  const [sent, setSent] = useState<{ name: string; email: string; id?: string } | null>(null);
  const attempted = useRef(false);
  const startedAt = useRef(0);
  const form = useRef<HTMLFormElement | null>(null);
  /** Set when "Send another message" brings the form back, so its first field takes focus. */
  const refocus = useRef(false);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const set = (field: keyof Values) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const next = { ...values, [field]: e.target.value };
    setValues(next);
    if (attempted.current) setErrors(validate(next));
  };

  const toggleService = (id: string) => {
    setValues((v) => ({ ...v, services: v.services.includes(id) ? v.services.filter((s) => s !== id) : [...v.services, id] }));
  };

  const focusFirst = (errs: Errors) => {
    const first = ORDER.find((f) => errs[f]);
    if (first) form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    attempted.current = true;
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setStatus('idle');
      focusFirst(errs);
      return;
    }
    setStatus('sending');
    setNotice('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ ...values, startedAt: startedAt.current }),
      });
      const data: ApiResponse | null = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setSent({ name: values.name.trim().split(/\s+/)[0], email: values.email.trim(), id: data.id });
        setStatus('sent');
        setValues(EMPTY);
        attempted.current = false;
        return;
      }
      if (res.status === 422 && data?.fields) {
        setErrors(data.fields);
        setStatus('idle');
        focusFirst(data.fields);
        return;
      }
      setStatus('error');
      setNotice(failureMessage(res.status, data));
    } catch {
      setStatus('error');
      setNotice(`We could not reach the server. Please check your connection and try again.${site.email ? ` You can also write to ${site.email}.` : ''}`);
    }
  };

  /*
   * Focus follows the panel that replaces the control the visitor used.
   * AnimatePresence (mode "wait") mounts the new panel only after the old one
   * has left, so the focus moves happen in stable callback refs at mount time
   * rather than in an effect keyed to `status`, which would run too early.
   */
  const donePanel = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    el.focus({ preventScroll: true });
    // The confirmation is shorter than the form it replaces: bring it into view.
    const top = el.getBoundingClientRect().top;
    if (top < 96 || top > window.innerHeight * 0.6) scrollToTarget(el, { offset: -120, duration: 1.2 });
  }, []);

  const formPanel = useCallback((el: HTMLFormElement | null) => {
    form.current = el;
    if (el && refocus.current) {
      refocus.current = false;
      el.querySelector<HTMLElement>('[name="name"]')?.focus({ preventScroll: true });
    }
  }, []);

  const describedBy = (f: Field) => (errors[f] ? `contact-${f}-error` : undefined);

  return (
    <div className={styles.wrap}>
      <AnimatePresence mode="wait" initial={false}>
        {status === 'sent' && sent ? (
          <motion.div
            key="done"
            ref={donePanel}
            className={styles.done}
            tabIndex={-1}
            role="status"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] } }}
            exit={{ opacity: 0, y: -16, transition: { duration: 0.3 } }}
          >
            <svg className={styles.check} viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="30" />
              <path d="M20 33l8 8 16-18" />
            </svg>
            <p className="mono">Message received</p>
            <p className={styles.doneTitle}>Thank you, {sent.name}.</p>
            <p className={styles.doneText}>
              Your message is with us. We will reply to <strong>{sent.email}</strong>.
            </p>
            {sent.id && <p className={`mono ${styles.ref}`}>Ref. {sent.id.slice(0, 8)}</p>}
            <Button
              variant="quiet"
              icon="arrow"
              onClick={() => {
                refocus.current = true;
                setStatus('idle');
              }}
            >
              Send another message
            </Button>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            ref={formPanel}
            className={styles.form}
            action="/api/contact"
            method="post"
            noValidate
            onSubmit={submit}
            aria-describedby={notice ? 'contact-notice' : undefined}
            aria-busy={status === 'sending' || undefined}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.5 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
          >
            <div className={styles.row}>
              <div className={styles.field} data-invalid={errors.name ? '' : undefined}>
                <label htmlFor="contact-name" className="mono">
                  Your name
                </label>
                <div className={styles.control}>
                    <input
                    id="contact-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={120}
                    value={values.name}
                    onChange={set('name')}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={describedBy('name')}
                  />
                  <span className={styles.underline} aria-hidden="true" />
                </div>
                {errors.name && (
                  <p id="contact-name-error" className={styles.error}>
                    {errors.name}
                  </p>
                )}
              </div>
              <div className={styles.field} data-invalid={errors.email ? '' : undefined}>
                <label htmlFor="contact-email" className="mono">
                  Email
                </label>
                <div className={styles.control}>
                    <input
                    id="contact-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={values.email}
                    onChange={set('email')}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={describedBy('email')}
                  />
                  <span className={styles.underline} aria-hidden="true" />
                </div>
                {errors.email && (
                  <p id="contact-email-error" className={styles.error}>
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div className={styles.field} data-invalid={errors.company ? '' : undefined}>
              <label htmlFor="contact-company" className="mono">
                Company <span className={styles.optional}>(optional)</span>
              </label>
              <div className={styles.control}>
                  <input
                  id="contact-company"
                  name="company"
                  type="text"
                  autoComplete="organization"
                  maxLength={160}
                  value={values.company}
                  onChange={set('company')}
                  aria-invalid={Boolean(errors.company)}
                  aria-describedby={describedBy('company')}
                />
                <span className={styles.underline} aria-hidden="true" />
              </div>
              {errors.company && (
                <p id="contact-company-error" className={styles.error}>
                  {errors.company}
                </p>
              )}
            </div>

            <fieldset className={styles.services}>
              <legend className="mono">
                What can we help with? <span className={styles.optional}>(optional)</span>
              </legend>
              <div className={styles.chips}>
                {services.map((s) => {
                  const on = values.services.includes(s.id);
                  return (
                    <label key={s.id} className={styles.chip} data-on={on || undefined}>
                      <input type="checkbox" name="services" value={s.id} checked={on} onChange={() => toggleService(s.id)} />
                      <span>{s.title}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className={styles.field} data-invalid={errors.message ? '' : undefined}>
              <label htmlFor="contact-message" className="mono">
                About the project
              </label>
              <div className={styles.control}>
                  <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  required
                  maxLength={5000}
                  value={values.message}
                  onChange={set('message')}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={describedBy('message')}
                  placeholder="Goals, timing, anything we should know."
                />
                <span className={styles.underline} aria-hidden="true" />
              </div>
              {errors.message && (
                <p id="contact-message-error" className={styles.error}>
                  {errors.message}
                </p>
              )}
            </div>

            <div className={styles.honeypot} aria-hidden="true">
              <label htmlFor="contact-website">Leave this field empty</label>
              <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} />
            </div>

            <div className={styles.footer}>
              <p className={styles.consent}>
                By sending this form you agree that we use your details to reply to you. See the{' '}
                <TransitionLink to="/privacy" className={styles.inlineLink}>
                  privacy note
                </TransitionLink>
                .
              </p>
              <Button
                type="submit"
                variant="solid"
                size="lg"
                busy={status === 'sending'}
                trailing={status === 'sending' ? <span className={styles.spinner} aria-hidden="true" /> : undefined}
                icon={status === 'sending' ? 'none' : 'arrow'}
              >
                {status === 'sending' ? 'Sending' : 'Send message'}
              </Button>
            </div>

            <div id="contact-notice" className={styles.notice} role="alert" aria-live="assertive">
              {status === 'error' && notice}
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
