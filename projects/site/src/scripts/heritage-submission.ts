import {submissionData, submissionErrors, submissionReceipt, createSubmissionAttempts} from '../lib/heritage-submission.mjs';

function initializeSubmission() {
  const form = document.querySelector<HTMLFormElement>('#heritage-submission');
  if (!form) return;
  const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const send = element<HTMLButtonElement>('submission-send');
  const status = element('submission-status');
  const receipt = element('submission-receipt');
  const receiptStatus = element('receipt-status');
  const withdraw = element<HTMLButtonElement>('submission-withdraw');
  const download = element<HTMLButtonElement>('submission-download');
  const controls = [...form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')];
  const originalDescriptions = new Map(controls.map(control => [control, control.getAttribute('aria-describedby') || '']));
  let busy = false, dirty = false, submitted = false;
  let reference = '', receivedAt = new Date();
  let attemptReference = createSubmissionAttempts(() => `OH-${crypto.randomUUID()}`);
  const touched = new Set<string>();
  const read = () => {
    const values = Object.fromEntries(new FormData(form));
    return submissionData({...values, permission: values.permission === 'on', reviewConsent: values.reviewConsent === 'on'});
  };
  function showError(name: string, message = '') {
    const error = document.getElementById(`error-${name}`);
    if (!error) return;
    error.textContent = message;
    error.hidden = !message;
    for (const control of controls.filter(item => item.name === name)) {
      control.setAttribute('aria-invalid', String(Boolean(message)));
      const description = [originalDescriptions.get(control), message ? error.id : ''].filter(Boolean).join(' ');
      if (description) control.setAttribute('aria-describedby', description);
      else control.removeAttribute('aria-describedby');
    }
  }
  function setBusy(value: boolean) {
    busy = value;
    send.disabled = value;
    send.textContent = value ? 'Sending…' : 'Submit for review';
    // Lock the submitted snapshot until its acknowledgement, without hiding focus.
    for (const control of controls) control.disabled = value;
    form.setAttribute('aria-busy', String(value));
  }
  async function withDeadline<T>(operation: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    try {
      return await Promise.race([operation, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Acknowledgement timed out')), 30000);
      })]);
    } finally { clearTimeout(timer!); }
  }
  for (const control of controls) {
    control.addEventListener('input', () => {
      dirty = true;
      touched.add(control.name);
      showError(control.name);
      if (control.name === 'link' || control.name === 'text') showError('text');
    });
    control.addEventListener('blur', () => {
      if (touched.has(control.name) || submitted) showError(control.name, submissionErrors(read())[control.name]);
    });
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    submitted = true;
    const data = read();
    const errors = submissionErrors(data);
    controls.forEach(control => showError(control.name, errors[control.name]));
    if (Object.keys(errors).length) {
      status.textContent = 'Please check the marked fields. Nothing has been sent.';
      controls.find(control => errors[control.name])?.focus();
      return;
    }
    if (element<HTMLInputElement>('submission-website').value) {
      status.textContent = 'We could not send this submission. Please check the form and try again.';
      status.focus();
      return;
    }
    const currentReference = attemptReference(data);
    setBusy(true);
    status.textContent = 'Sending your contribution. Please keep this page open.';
    try {
      // Private data is sent only here, after an explicit, valid submission.
      await withDeadline(import('./heritage-submission-firebase').then(service => service.sendHeritageSubmission(currentReference, data)));
      reference = currentReference;
      receivedAt = new Date();
      dirty = false;
      element('receipt-reference').textContent = reference;
      form.hidden = true;
      receipt.hidden = false;
      element('receipt-heading').focus();
    } catch {
      status.textContent = 'We could not confirm receipt. Your work is still in this form. Keep this page open and retry without changing the contribution; retries use the same reference to avoid a duplicate. If you leave, copy your work first.';
      status.focus();
    } finally { setBusy(false); }
  });
  download.addEventListener('click', () => {
    if (!reference) return;
    const url = URL.createObjectURL(new Blob([submissionReceipt(reference, receivedAt)], {type: 'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${reference}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    receiptStatus.textContent = 'Receipt download requested. Check your browser’s downloads.';
  });
  element('submission-another').addEventListener('click', () => {
    if (busy) return;
    form.reset();
    controls.forEach(control => showError(control.name));
    touched.clear();
    submitted = dirty = false;
    reference = '';
    attemptReference = createSubmissionAttempts(() => `OH-${crypto.randomUUID()}`);
    status.textContent = receiptStatus.textContent = '';
    withdraw.disabled = download.disabled = false;
    receipt.hidden = true;
    form.hidden = false;
    element('submission-name').focus();
  });
  withdraw.addEventListener('click', async () => {
    if (busy || !reference || !window.confirm('Withdraw this submission from editorial review? This removes the saved submission.')) return;
    busy = true;
    withdraw.disabled = true;
    element<HTMLButtonElement>('submission-another').disabled = true;
    receiptStatus.textContent = 'Withdrawing your submission…';
    try {
      await withDeadline(import('./heritage-submission-firebase').then(service => service.withdrawHeritageSubmission(reference)));
      receiptStatus.textContent = 'Your saved submission has been withdrawn. Copies already downloaded by an editor cannot be recalled.';
      download.disabled = true;
    } catch {
      receiptStatus.textContent = 'We could not confirm withdrawal. Keep this page open and try again.';
      withdraw.disabled = false;
    } finally {
      busy = false;
      element<HTMLButtonElement>('submission-another').disabled = false;
    }
  });
  window.addEventListener('beforeunload', event => {
    if (dirty || busy) { event.preventDefault(); event.returnValue = ''; }
  });
  // Static hosting has no safe non-JavaScript POST handler. Reveal only after
  // interception is installed; the hidden/inert form never leaks a GET draft.
  form.noValidate = true;
  form.inert = false;
  form.hidden = false;
  element('submission-loading').hidden = true;
}
initializeSubmission();
