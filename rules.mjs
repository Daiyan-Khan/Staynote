// All decisions are deterministic demo rules. The note is plain text, never a command.
export function validEmail(value) {
  if (typeof value !== 'string') return false;
  const [local, domain, extra] = value.split('@');
  return extra === undefined && domain?.toLowerCase() === 'example.test' &&
    local.length <= 64 && /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i.test(local);
}

export function countText(value) {
  return Array.from(value.trim()).length;
}

export function validateGuest({ text, invite, name, email }) {
  const errors = {};
  const length = countText(text);
  if (!length) errors.text = 'Write a note for Jo before you leave.';
  if (length > 500) errors.text = 'Shorten your note to 500 characters or fewer.';
  if (invite && !declinesEmail(text)) {
    if (!name?.trim()) errors.name = 'Enter a fictional name for the invitation.';
    if (!validEmail(email?.trim())) errors.email = 'Use a demo address ending in @example.test, such as alex@example.test.';
  }
  return errors;
}

export function hasPermission(note) {
  return note.invite === true && !!note.name?.trim() && validEmail(note.email) && !declinesEmail(note.text);
}

const issues = /\b(?:heater|broken|broke|complain(?:t|ts|ed|ing)?|faulty|leak(?:ed|s|ing)?|dirty|filthy|unsafe|unhappy|disappoint(?:ed|ing|ment)|nois[ey]|too loud|bad service|problem|issue|refund|mould|mold|bedbugs?|no hot water|poor service|damaged)\b/i;
const fault = /\b(?:(?:isn|wasn|aren|weren|didn|doesn|don|won|wouldn)['’]t|not|stopped) work(?:ing)?\b/i;

export function declinesEmail(text) {
  const words = text.replace(/\s+/g, ' ');
  return /\b(?:unsubscribe|no (?:more |further )?(?:marketing |promotional )?(?:e-?mails?|messages?|contact))\b/i.test(words) ||
    /\b(?:do not|don['’]t|never|stop|avoid) (?:e-?mail(?:ing)?|contact(?:ing)?|messag(?:e|ing))\b/i.test(words) ||
    /\b(?:do not|don['’]t|never|stop) (?:want|send(?:ing)?) (?:me |us )?(?:any |an )?(?:more |further )?(?:marketing |promotional )?(?:e-?mails?|messages?)\b/i.test(words);
}

export function decision(note) {
  if (note.flagged || issues.test(note.text) || fault.test(note.text)) return 'service';
  if (!hasPermission(note)) return 'feedback';
  return 'reply';
}

export function canCompare(note) {
  return decision(note) === 'reply' && note.channel === 'site' && note.visit === 'returning';
}

const months = 'January February March April May June July August September October November December'.split(' ');
const seasons = ['spring', 'summer', 'autumn', 'winter'];

function requestIn(text) {
  const words = text.toLowerCase();
  const negated = /\b(?:no|not|never|avoid|except|instead of|don['’]t|wouldn['’]t|won['’]t|can['’]t|cannot|without)\b/i.test(words);
  if (negated) return {};
  const seven = /\broom\s+(?:seven|7)\b/i.test(text);
  const quiet = /\bquiet\s+room\b/i.test(text);
  const room = seven === quiet ? '' : seven ? 'Room Seven' : 'a quiet room';
  // Only use plausible requests. A past visit or a name like Summer is not a booking date.
  const requests = words.split(/[.?!\n]+/).filter(sentence =>
    !/\b(?:last|ago|was|were|had|stayed|visited|enjoyed|loved|thanks for|thank you for|previous)\b/.test(sentence));
  const dates = [...months, ...seasons].filter(label => requests.some(sentence => {
    if (label === 'May') return /\b(?:in|this|next|during|for|early|late|mid)[ -]may\b/.test(sentence);
    return new RegExp('\\b' + label + '\\b', 'i').test(sentence);
  }));
  const when = dates.length === 1 && requests.some(sentence =>
    new RegExp('\\b(?:in|during|this|next|for|early|late|mid|back|visiting|returning)[ -]' + dates[0] + '\\b', 'i').test(sentence)
      || sentence.trim() === dates[0].toLowerCase()) ? dates[0] : '';
  return { room, when };
}

export function suggestion(seed, note) {
  if (decision(note) !== 'reply') return null;
  const { when, room } = requestIn(note.text);
  const first = note.name.trim().split(/\s+/)[0];
  const welcome = when ? 'we’d love to see you in ' + when : 'thanks for your note';
  const check = room ? 'whether ' + room + ' is free' : 'availability';
  const body = `Hi ${first}, ${welcome}. Send me your dates and I’ll check ${check}.\nWarmly, ${seed.property.owner}`;
  const title = room ? 'Offer to check ' + room : when ? 'Ask about dates in ' + when : 'Ask about possible dates';
  let reason;
  if (note.channel === 'direct') {
    reason = `${first} already books direct. A personal reply saves $0 in booking fees.`;
  } else if (canCompare(note)) {
    reason = room ? `${first} asked for a room, so start without a discount.` : 'Start with a personal reply at the usual rate.';
  } else {
    reason = 'The booking route is unknown. Keep the reply personal and skip the incentive.';
  }
  return { title, reason, body };
}

export function offerById(seed, id) {
  const offer = seed.offers.find(item => item.id === id);
  if (!offer) throw Error('Select one of the available offers');
  return offer;
}

export function comparison(seed, channel, offerId) {
  if (channel !== 'site' && channel !== 'direct') return null;
  const { nightlyCents: rate, commissionPercent } = seed.property;
  const offer = offerById(seed, offerId);
  const cost = offer.costCents ?? Math.round(rate * offer.discountPercent / 100);
  const fee = channel === 'site' ? Math.round(rate * commissionPercent / 100) : 0;
  const baseline = rate - fee;
  const direct = rate - cost;
  return { rate, cost, fee, baseline, direct, difference: direct - baseline };
}

export function dollars(cents, signed = false) {
  const sign = cents < 0 ? '−' : signed && cents > 0 ? '+' : '';
  return sign + '$' + (Math.abs(cents) / 100).toFixed(cents % 100 ? 2 : 0);
}

export function rewardLine(seed, offerId) {
  const offer = offerById(seed, offerId);
  if (offer.id === 'coffee') return 'Book directly with us and enjoy a breakfast voucher for two.';
  if (offer.id === 'quarter') return `Book directly with us for ${offer.discountPercent}% off one night.`;
  return '';
}
