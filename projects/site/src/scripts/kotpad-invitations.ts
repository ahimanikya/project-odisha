  import {createSubmissionAttempts, submissionData, submissionErrors} from '../lib/heritage-submission.mjs';

  const bookTitle = 'Mirgan Households and Kotpad Textiles';
  for (const form of document.querySelectorAll<HTMLFormElement>('form[data-kotpad-invitation]')) {
    const memory = form.dataset.kotpadInvitation === 'memory';
    const panel = form.closest('details')!;
    const status = panel.querySelector<HTMLElement>('.invite-status')!;
    const fields = form.querySelector('fieldset')!;
    const referenceFor = createSubmissionAttempts(() => 'OH-' + crypto.randomUUID());
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (fields.disabled || form.hidden) return;
      const values = new FormData(form);
      const agreed = values.has('consent');
      const data = submissionData({
        name: values.get('name'), email: values.get('email'), text: values.get('text'),
        title: bookTitle + (memory ? ' — Reader memory' : ' — Printed copy request'),
        description: memory ? 'Private recollection for the author. Seek permission before publication.' : 'Reader requesting a printed copy for feedback. Contact by email about availability.',
        kind: memory ? 'story' : 'other', permission: agreed, reviewConsent: agreed
      });
      const errors = submissionErrors(data);
      const bad = Object.keys(errors)[0];
      if (bad) {
        status.textContent = bad === 'text' ? 'Please enter a message.' : errors[bad];
        form.querySelector<HTMLElement>('[name="' + bad + '"]')?.focus();
        return;
      }
      fields.disabled = true;
      status.textContent = 'Sending privately…';
      let timer: number | undefined;
      try {
        const reference = referenceFor(data);
        await Promise.race([
          import('../scripts/heritage-submission-firebase').then(service => service.sendHeritageSubmission(reference, data)),
          new Promise((_,reject) => { timer = window.setTimeout(() => reject(new Error('Timeout')),30000); })
        ]);
        form.reset();
        form.hidden = true;
        status.textContent = (memory ? 'Thank you for sharing your memory.' : 'Request received. We’ll email you if a copy is available.') + ' Your reference is ' + reference + '.';
      } catch {
        status.textContent = 'We couldn’t confirm receipt. Keep this page open and retry with the same details to avoid a duplicate.';
      } finally {
        window.clearTimeout(timer);
        fields.disabled = false;
        status.focus({preventScroll:true});
      }
    });
    form.hidden = false;
    if (location.hash === '#' + panel.id) panel.open = true;
  }
