import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshDemo, routeFor } from '../app/model.mjs';
import { bookStay, editDeal, freshStays, newSearch, quoteStay, quoteTerms, updateStay } from '../app/stays-model.mjs';

const seed = JSON.parse(readFileSync(new URL('../demo/guests.json', import.meta.url)));

function book(state, draft, note) {
  const terms = quoteTerms(quoteStay(seed, state, draft, note));
  const result = bookStay(seed, state, draft, terms, note);
  assert.ok(result.booking, result.error);
  return result.booking;
}

test('an approved café perk has a cap, checks stale quotes and returns on cancellation', () => {
  const state = freshStays();
  const draft = newSearch('first');
  assert.equal(quoteStay(seed, state, draft).offer, null);
  assert.equal(editDeal(state, 'cafe', 'active', { minNights: 2, cap: 1, costCents: 1000 }), '');
  const displayed = quoteTerms(quoteStay(seed, state, draft));
  const booking = book(state, draft);
  assert.equal(booking.offerId, 'cafe');
  assert.equal(booking.totalCents, 40000);
  assert.match(bookStay(seed, state, draft, displayed).error, /changed/);
  assert.equal(bookStay(seed, state, draft, displayed, null, booking.id).booking, booking);
  assert.equal(updateStay(state, booking.id, 'cancel-booking'), '');
  assert.equal(quoteStay(seed, state, draft).offer.id, 'cafe');
  assert.equal(quoteStay(seed, state, { ...draft, checkout: '2027-07-10' }).offer, null);
});

test('party size and sold-out dates constrain available rooms and alternatives', () => {
  const state = freshStays();
  const family = { ...newSearch('first'), kids: 2, preference: 'none' };
  const quote = quoteStay(seed, state, family);
  assert.deepEqual(quote.available, ['family']);
  assert.equal(quote.totalCents, 52000);
  assert.equal(quote.offer.id, 'family');
  const full = { ...family, checkin: '2027-07-16', checkout: '2027-07-18' };
  const alternate = quoteStay(seed, state, full);
  assert.deepEqual(alternate.available, []);
  assert.deepEqual(alternate.next, { checkin: '2027-07-18', checkout: '2027-07-20' });
  assert.match(quoteStay(seed, state, { ...family, checkin: '2027-06-31' }).error, /Choose dates/);
});

test('Room Seven requests coexist until Jo allocates the room', () => {
  const state = freshStays();
  const draft = newSearch('returning');
  const first = book(state, draft);
  const second = book(state, draft);
  assert.equal(first.roomSeven, 'requested');
  assert.equal(updateStay(state, first.id, 'confirm-room'), '');
  assert.match(updateStay(state, second.id, 'confirm-room'), /already allocated/);
  assert.equal(updateStay(state, first.id, 'cancel-booking'), '');
  assert.equal(updateStay(state, second.id, 'confirm-room'), '');
});

test('a mock invitation only applies eligible saved terms and excludes campaign stacking', () => {
  const state = freshStays();
  const demo = freshDemo(seed);
  const ellie = demo.notes.find(note => note.id === 'ellie');
  const draft = newSearch('returning', 'invitation');
  ellie.draft = { body: 'See you soon!', offer: 'quarter' };
  assert.equal(quoteStay(seed, state, draft, ellie).offer, null);
  assert.equal(routeFor(seed, demo, '#stays/invitation/1').stayTab, 'returning');
  assert.equal(routeFor(seed, demo, '#stays/invitation/2').view, 'list');

  ellie.saved = ellie.draft;
  ellie.status = 'reviewed';
  const quote = quoteStay(seed, state, draft, ellie);
  assert.equal(quote.totalCents, 35000);
  assert.equal(quoteStay(seed, state, { ...draft, includeOffer: false }, ellie).totalCents, 40000);
  assert.equal(book(state, draft, ellie).offerLabel, '25% off');
  assert.equal(quoteStay(seed, state, draft, ellie).offer, null);
  ellie.flagged = true;
  assert.match(bookStay(seed, state, draft, '', ellie).error, /no longer available/);
});
