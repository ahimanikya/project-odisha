export const HERITAGE_LIMITS = Object.freeze({name:120,email:254,title:180,language:80,description:3000,text:100000,link:2048,credit:180});
export const HERITAGE_KINDS = Object.freeze(['story','essay','photographs','research','other']);
const fields = Object.keys(HERITAGE_LIMITS);

export function submissionData(input) {
  const data = Object.fromEntries(fields.map(key => [key, typeof input[key] === 'string' ? (key === 'text' ? input[key] : input[key].trim()) : '']));
  data.kind = typeof input.kind === 'string' ? input.kind : '';
  data.permission = input.permission === true;
  data.reviewConsent = input.reviewConsent === true;
  return data;
}

export function submissionErrors(data) {
  const errors = {};
  for (const field of fields) {
    if (typeof data[field] !== 'string' || data[field].length > HERITAGE_LIMITS[field]) errors[field] = `Please keep this field within ${HERITAGE_LIMITS[field].toLocaleString('en')} characters.`;
  }
  for (const field of ['name','email','title','description']) {
    if (typeof data[field] !== 'string' || !data[field].trim()) errors[field] = 'Please complete this field.';
  }
  if (!HERITAGE_KINDS.includes(data.kind)) errors.kind = 'Please choose a contribution type.';
  if (typeof data.email === 'string' && data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(data.email)) errors.email = 'Please enter an email address such as name@example.com.';
  if (data.link) {
    try {
      const url = new URL(data.link);
      if (!/^https:\/\//u.test(data.link) || url.protocol !== 'https:' || !url.hostname || url.username || url.password || /[\s\\]/u.test(data.link)) throw new Error('Invalid link');
    } catch { errors.link = 'Please use a complete HTTPS link without a username or password in the address.'; }
  }
  if (!(typeof data.text === 'string' && data.text.trim()) && !(typeof data.link === 'string' && data.link.trim())) errors.text = 'Please paste your manuscript or provide a document or photograph link below.';
  if (data.permission !== true) errors.permission = 'Please confirm that you have permission to share this work for review.';
  if (data.reviewConsent !== true) errors.reviewConsent = 'Please confirm that we may review your submission and contact you about it.';
  return errors;
}

export function sameSubmission(saved, expected) {
  return [...fields,'kind','permission','reviewConsent','schemaVersion','reference'].every(key => saved?.[key] === expected[key]);
}

export function submissionReceipt(reference, receivedAt = new Date()) {
  return `Odisha Heritage — submission received\nReference: ${reference}\nReceived: ${receivedAt.toISOString()}\n\nReceived for editorial review. This is not acceptance for publication. Keep this reference for future correspondence.\nhttps://projectodisha.org/submit/\n`;
}

export function createSubmissionAttempts(makeReference) {
  const attempts = new Map();
  return data => {
    const key = JSON.stringify(data);
    if (!attempts.has(key)) attempts.set(key, makeReference());
    return attempts.get(key);
  };
}

// A UI deadline cannot cancel a transaction: retries must share its promise.
export function createSubmissionOperations() {
  const pending = new Map();
  const withdrawals = new Map();
  return {
    send(reference, data, operation) {
      if (withdrawals.has(reference)) return Promise.reject(new Error('Submission withdrawn'));
      const key = JSON.stringify(data), current = pending.get(reference);
      if (current) return current.key === key ? current.promise : Promise.reject(new Error('Reference conflict'));
      const promise = Promise.resolve().then(operation).finally(() => pending.delete(reference));
      pending.set(reference, {key, promise});
      return promise;
    },
    withdraw(reference, operation) {
      const current = withdrawals.get(reference);
      if (current) return current;
      const promise = Promise.resolve(pending.get(reference)?.promise).catch(() => {}).then(operation).catch(error => {
        withdrawals.delete(reference);
        throw error;
      });
      withdrawals.set(reference, promise);
      return promise;
    }
  };
}
