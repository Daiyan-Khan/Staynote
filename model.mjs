import { validateGuest, declinesEmail, decision, canCompare, suggestion } from './rules.mjs';

export function freshDemo(seed) {
  return {
    version: seed.version,
    epoch: crypto.randomUUID(),
    notes: seed.notes.map(note => ({ ...note }))
  };
}

// A public reference is a sample number or a random ID. Never put names or notes in URLs.
export function refFor(seed, note) {
  const index = seed.notes.findIndex(sample => sample.id === note.id);
  return index < 0 ? note.id : String(index + 1);
}

export function addNote(state, input, id = crypto.randomUUID()) {
  if (Object.keys(validateGuest(input)).length) throw Error('Invalid note');
  const existing = state.notes.find(note => note.id === id);
  if (existing) return existing;
  const invite = input.invite === true && !declinesEmail(input.text);
  const note = {
    id, text: input.text.trim(), invite,
    name: invite ? input.name.trim() : 'Guest note',
    email: invite ? input.email.trim() : null,
    visit: 'unknown', channel: 'unknown', status: 'open'
  };
  state.notes.unshift(note);
  return note;
}

function validIdentity(seed, note) {
  const sample = seed.notes.find(item => item.id === note.id);
  if (sample) {
    return ['name', 'visit', 'channel', 'text', 'email', 'invite']
      .every(key => note[key] === sample[key]);
  }
  return typeof note.id === 'string' && /^[a-f0-9-]{36}$/.test(note.id) &&
    note.visit === 'unknown' && note.channel === 'unknown' &&
    typeof note.text === 'string' && typeof note.name === 'string' &&
    typeof note.invite === 'boolean' &&
    (note.invite ? typeof note.email === 'string' && !declinesEmail(note.text)
      : note.email === null && note.name === 'Guest note') &&
    !Object.keys(validateGuest(note)).length;
}

export function readDemo(seed, raw) {
  const state = JSON.parse(raw);
  if (state?.version !== seed.version || typeof state.epoch !== 'string' ||
      !Array.isArray(state.notes)) throw Error('Unknown demo data');
  const ids = new Set();
  for (const note of state.notes) {
    if (!note || ids.has(note.id) || !validIdentity(seed, note) || !validWork(seed, note) ||
        !['open', 'reviewed'].includes(note.status)) throw Error('Invalid note data');
    ids.add(note.id);
  }
  if (!seed.notes.every(note => ids.has(note.id))) throw Error('Missing samples');
  return state;
}

export function routeFor(seed, state, hash, previous) {
  const lookup = ref => state.notes.find(n => refFor(seed, n) === ref);
  const selected = previous?.epoch === state.epoch ? lookup(previous.ref) : null;
  const stay = hash.match(/^#stays\/(first|returning|deals|bookings)$/);
  if (stay) return { view: 'stays', stayTab: stay[1] };
  const invite = hash.match(/^#stays\/invitation\/([a-z0-9-]+)$/);
  const invited = invite && lookup(invite[1]);
  if (invited && messageFor(seed, invited)?.body.trim()) {
    return { view: 'stays', stayTab: 'returning', note: invited };
  }
  const match = hash.match(/^#(note|thanks|reply|preview|enquiry)\/([a-z0-9-]+)$/);
  const note = match && lookup(match[2]);
  if (hash === '#guest') return { view: 'guest', note: selected };
  if (note) {
    const view = match[1];
    const message = messageFor(seed, note);
    if (view === 'note' || (view === 'thanks' && note.visit === 'unknown') ||
        (view === 'reply' && message && note.status === 'open') ||
        (['preview', 'enquiry'].includes(view) && message?.body.trim())) {
      return { view, note, status: note.status };
    }
    return { view: 'list', status: note.status, note };
  }
  const status = hash === '#reviewed' ? 'reviewed' : 'open';
  const first = state.notes.find(n => n.status === status);
  const fallback = state.notes.find(n => n.id === seed.defaultId && n.status === status);
  const current = selected?.status === status ? selected : (!hash && fallback) || first;
  return { view: 'list', status, note: current };
}

function validOffer(seed, note, offer) {
  return (offer === 'none' || canCompare(note)) && seed.offers.some(item => item.id === offer);
}

function validWork(seed, note) {
  if (['flagged', 'followUp'].some(key => key in note && typeof note[key] !== 'boolean')) return false;
  if (note.followUp && decision(note) !== 'service') return false;
  // A reversible manual flag pauses work. It never enables an ineligible reply.
  const original = note.flagged ? { ...note, flagged: false } : note;
  for (const key of ['draft', 'saved']) {
    if (!(key in note)) continue;
    const msg = note[key];
    if (decision(original) !== 'reply' || typeof msg?.body !== 'string' ||
        (key === 'saved' && !msg.body.trim()) || !validOffer(seed, original, msg.offer)) return false;
  }
  return true;
}

export function messageFor(seed, note) {
  if (decision(note) !== 'reply') return null;
  if (note.status === 'reviewed') return note.saved || null;
  return note.draft || note.saved || { body: suggestion(seed, note).body, offer: 'none' };
}

export function editDraft(seed, note, changes) {
  if (note.status !== 'open' || decision(note) !== 'reply') return false;
  const { body, offer } = { ...messageFor(seed, note), ...changes };
  if (typeof body !== 'string' || !validOffer(seed, note, offer)) return false;
  note.draft = { body, offer };
  return true;
}

export function saveReply(seed, note) {
  const message = messageFor(seed, note);
  if (note.status !== 'open' || !message?.body.trim()) return false;
  note.saved = { body: message.body.trim(), offer: message.offer };
  delete note.draft;
  note.status = 'reviewed';
  return true;
}

export function changeStatus(note, action) {
  if (note.status === 'reviewed') {
    if (action !== 'reopen') return false;
    note.status = 'open';
  } else if (action === 'review') {
    note.status = 'reviewed';
  } else if (action === 'flag' && !note.followUp && (note.flagged || decision(note) !== 'service')) {
    note.flagged = !note.flagged;
  } else if (action === 'follow-up' && decision(note) === 'service') {
    note.followUp = !note.followUp;
  } else {
    return false;
  }
  return true;
}
