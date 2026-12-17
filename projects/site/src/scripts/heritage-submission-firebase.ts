import {initializeApp, getApps} from 'firebase/app';
import {getAuth, setPersistence, browserSessionPersistence, signInAnonymously} from 'firebase/auth';
import {getFirestore, doc, runTransaction, deleteDoc, serverTimestamp, setLogLevel} from 'firebase/firestore/lite';
import {sameSubmission, submissionErrors, createSubmissionOperations} from '../lib/heritage-submission.mjs';

// This module is loaded only after an explicit, valid submission. Client project
// identifiers are public; access is enforced by the isolated Firestore rules.
const appName = 'heritage-submissions';
// Firestore's default warnings include failed RPC payloads. Private manuscripts
// and reply addresses must never enter the browser console.
setLogLevel('silent');
const app = getApps().find(item => item.name === appName) || initializeApp({apiKey:'AIzaSyCcNSm5Mhb3L27XT0XGBZqyQpR88zA6dK4',authDomain:'utkal-project.firebaseapp.com',projectId:'utkal-project',appId:'1:1091060731108:web:6c36e74785b825303df0f1'}, appName);
const auth = getAuth(app), db = getFirestore(app);
let identity: Promise<string> | undefined;
const operations = createSubmissionOperations();
function owner() {
  if (!identity) identity = (async () => {
    await setPersistence(auth, browserSessionPersistence);
    await auth.authStateReady();
    return (auth.currentUser || (await signInAnonymously(auth)).user).uid;
  })().catch(error => { identity = undefined; throw error; });
  return identity;
}

export async function sendHeritageSubmission(reference: string, data: Record<string, unknown>) {
  if (!/^OH-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(reference) || Object.keys(submissionErrors(data)).length) throw new Error('Invalid submission');
  return operations.send(reference, data, async () => {
    const uid = await owner(), ref = doc(db, 'heritageSubmissions', uid, 'entries', reference);
    const payload = {...data, schemaVersion:1, reference};
    await runTransaction(db, async transaction => {
      const existing = await transaction.get(ref);
      if (existing.exists()) {
        if (!sameSubmission(existing.data(), payload)) throw new Error('Reference conflict');
        return;
      }
      transaction.set(ref, {...payload, createdAt:serverTimestamp()});
    });
    return {reference};
  });
}

export async function withdrawHeritageSubmission(reference: string) {
  if (!/^OH-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(reference)) throw new Error('Invalid reference');
  return operations.withdraw(reference, async () => {
    const uid = await owner();
    await deleteDoc(doc(db, 'heritageSubmissions', uid, 'entries', reference));
  });
}
