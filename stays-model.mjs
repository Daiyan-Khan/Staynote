import { canCompare, decision, rewardLine } from './rules.mjs';

export const start = '2027-06-01';
export const end = '2028-06-01';
const unavailable = { checkin: '2027-07-16', checkout: '2027-07-18' };
const day = 86400000;
const preferences = ['none', 'cafes', 'late'];
const bookingSources = ['search', 'saved-link', 'invitation', 'direct'];
const returningGuestId = 'ellie';
const firstGuestId = 'mia';

const samplePreviousStay = {
  roomId: 'queen',
  roomSeven: true,
  checkin: '2027-04-23',
  checkout: '2027-04-25',
  adults: 2,
  kids: 0,
  preference: 'late',
  amenities: ['On-site parking', 'Courtyard seating']
};

export function stayRooms(seed) {
  const rate = seed.property.nightlyCents;
  return [
    { id: 'queen', name: 'Garden Queen', beds: '1 queen bed', capacity: 2, stock: 8, nightlyCents: rate,
      description: 'Ground floor with a garden outlook. Room Seven is one of the Garden Queens.', image: './assets/stay-queen.webp' },
    { id: 'twin', name: 'Courtyard Twin', beds: '2 single beds', capacity: 2, stock: 4, nightlyCents: rate + 1500,
      description: 'Two beds and a small table by the courtyard.', image: './assets/stay-twin.webp' },
    { id: 'family', name: 'Family Suite', beds: '1 queen and 2 single beds', capacity: 4, stock: 4, nightlyCents: rate + 6000,
      description: 'An extra sleeping area and a kitchenette.', image: './assets/stay-family.webp' }
  ];
}

export function freshStays() {
  return { bookings: [], deals: [
    { id: 'cafe', label: '$10 café voucher', description: 'Collect a voucher at reception for the local café.',
      reason: '12 of 28 sample two-night searches asked about local cafés.', role: 'all', preference: 'cafes',
      costCents: 1000, minNights: 2, cap: 20, status: 'pending' },
    { id: 'late', label: 'Late checkout', description: 'Keep your room until noon on departure day.',
      reason: 'Six returning guests asked for more time in the sample notes.', role: 'returning', preference: 'late',
      costCents: 800, minNights: 1, cap: 5, status: 'active' },
    { id: 'family', label: 'Family breakfast', description: 'A takeaway breakfast for the family on the first morning.',
      reason: 'Families in the sample often ask about breakfast.', role: 'family', preference: 'any',
      costCents: 1400, minNights: 2, cap: 12, status: 'active' }
  ] };
}

export function newSearch(role, source) {
  return {
    role, source: source || (role === 'first' ? 'direct' : 'saved-link'),
    checkin: '2027-07-09', checkout: '2027-07-11', adults: 2, kids: 0,
    preference: role === 'first' ? 'cafes' : 'late',
    room: 'queen', requestRoomSeven: role === 'returning', includeOffer: true, receipt: null
  };
}

function stayGuest(seed, draft, note) {
  if (note) return note;
  const returning = draft.role === 'returning';
  const id = returning ? returningGuestId : firstGuestId;
  return seed.notes.find(item => item.id === id) || { id, name: returning ? 'Ellie Hart' : 'Mia Park' };
}

function bookedGuestId(booking) {
  // Older snapshots identified the sample guest by its note or demo role.
  return booking.guestId || booking.noteId || (booking.role === 'returning' ? returningGuestId : firstGuestId);
}

function previousStay(seed, state, draft, note, rooms) {
  if (draft.role !== 'returning' || (draft.source === 'invitation' && (!note || decision(note) !== 'reply'))) {
    return null;
  }
  const guest = stayGuest(seed, draft, note);
  const latest = state.bookings
    .filter(booking => booking.status === 'completed' && bookedGuestId(booking) === guest.id)
    .sort((a, b) => b.checkout.localeCompare(a.checkout) || b.checkin.localeCompare(a.checkin))[0];
  const stay = latest || (guest.id === returningGuestId ? samplePreviousStay : null);
  if (!stay) return null;
  const room = rooms.find(item => item.id === stay.roomId);
  if (!room) return null;
  return {
    roomId: room.id,
    roomName: room.name,
    roomSeven: stay.roomSeven === true || stay.roomSeven === 'confirmed',
    checkin: stay.checkin,
    checkout: stay.checkout,
    adults: stay.adults,
    kids: stay.kids,
    preference: preferences.includes(stay.preference) ? stay.preference : 'none',
    amenities: [...(stay.amenities || [])],
    guestName: guest.name,
    image: room.image
  };
}

export function applyMemory(draft, memory) {
  if (draft.role !== 'returning' || !memory) return draft;
  const { roomId, roomSeven, adults, kids, preference } = memory;
  return Object.assign(draft, { room: roomId, requestRoomSeven: roomSeven, adults, kids, preference });
}

export function dateOffset(date, days) {
  return new Date(Date.parse(date) + days * day).toISOString().slice(0, 10);
}

function validDate(date) {
  return typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && dateOffset(date, 0) === date;
}

export function stayNights(dates) {
  return (Date.parse(dates.checkout) - Date.parse(dates.checkin)) / day;
}

export function searchError(draft) {
  if (!validDate(draft.checkin) || !validDate(draft.checkout) ||
      draft.checkin < start || draft.checkout > end || draft.checkout <= draft.checkin) {
    return 'Choose dates in order between 1 June 2027 and 1 June 2028.';
  }
  if (!Number.isInteger(draft.adults) || !Number.isInteger(draft.kids) ||
      draft.adults < 1 || draft.kids < 0 || draft.adults + draft.kids > 4) {
    return 'Choose one to four guests, including at least one adult.';
  }
  if (!preferences.includes(draft.preference)) return 'Choose one of the listed preferences.';
  return '';
}

export function overlap(a, b) {
  return a.checkin < b.checkout && b.checkin < a.checkout;
}

export function roomSevenAvailable(state, draft) {
  return !state.bookings.some(booking => booking.status !== 'cancelled' &&
    booking.roomSeven === 'confirmed' && overlap(booking, draft));
}

export function eligibleRooms(seed, state, draft) {
  if (searchError(draft) || overlap(draft, unavailable)) return [];
  const overlapping = state.bookings.filter(b => b.status !== 'cancelled' && overlap(b, draft));
  return stayRooms(seed).filter(room => {
    if (room.capacity < draft.adults + draft.kids) return false;
    const occupied = overlapping.filter(b => b.roomId === room.id);
    for (let date = draft.checkin; date < draft.checkout; date = dateOffset(date, 1)) {
      if (occupied.filter(b => b.checkin <= date && date < b.checkout).length >= room.stock) return false;
    }
    return true;
  });
}

function nextAvailable(seed, state, draft) {
  const nights = stayNights(draft);
  for (let checkin = dateOffset(draft.checkin, 1); checkin < end; checkin = dateOffset(checkin, 1)) {
    const checkout = dateOffset(checkin, nights);
    if (checkout > end) break;
    if (eligibleRooms(seed, state, { ...draft, checkin, checkout }).length) return { checkin, checkout };
  }
  return null;
}

export function uses(state, id) {
  return state.bookings.filter(b => b.status !== 'cancelled' && b.offerId === id).length;
}

function campaignOffers(state, draft, nights) {
  return state.deals.filter(deal => deal.status === 'active' && uses(state, deal.id) < deal.cap &&
    deal.minNights <= nights &&
    (deal.role === 'all' || deal.role === draft.role || (deal.role === 'family' && draft.kids > 0)) &&
    (deal.preference === 'any' || deal.preference === draft.preference))
    .sort((a, b) => Number(b.preference === draft.preference) - Number(a.preference === draft.preference) ||
      a.costCents - b.costCents)
    .map(deal => ({ ...deal, key: deal.id, discountCents: 0 }));
}

function invitationOffer(seed, state, note, nightlyCents) {
  if (!note || note.status !== 'reviewed' || !note.saved || !canCompare(note)) return null;
  if (state.bookings.some(b => b.noteId === note.id && b.status !== 'cancelled')) return null;
  const savedOffer = seed.offers.find(offer => offer.id === note.saved.offer);
  if (!savedOffer || savedOffer.id === 'none') return null;
  const discountCents = savedOffer.discountPercent ? Math.round(nightlyCents * savedOffer.discountPercent / 100) : 0;
  return { key: 'invitation', id: null, label: savedOffer.label, description: rewardLine(seed, savedOffer.id),
    costCents: savedOffer.costCents || 0, discountCents };
}

function eligibleOffers(seed, state, draft, note, room, nights) {
  if (!room) return [];
  if (draft.source !== 'invitation') return campaignOffers(state, draft, nights);
  const offer = invitationOffer(seed, state, note, room.nightlyCents);
  return offer ? [offer] : [];
}

function chosenOffer(draft, offers) {
  if (draft.role === 'returning') {
    if (draft.offerChoice !== undefined) return offers.find(offer => offer.key === draft.offerChoice) || null;
    // Honour a standard-rate choice made before the offer dropdown was added.
    if (draft.includeOffer === false) return null;
  }
  return offers[0] || null;
}

export function quoteStay(seed, state, draft, note = null) {
  const rooms = stayRooms(seed);
  const searchIssue = searchError(draft);
  const available = eligibleRooms(seed, state, draft);
  const selected = available.find(room => room.id === draft.room) || available[0] || null;
  const nights = searchIssue ? 0 : stayNights(draft);
  const offers = eligibleOffers(seed, state, draft, note, selected, nights);
  const offer = chosenOffer(draft, offers);
  const appliedOffer = draft.role === 'returning' || draft.includeOffer ? offer : null;
  const standardCents = (selected?.nightlyCents || 0) * nights;
  return {
    rooms, available: available.map(room => room.id), selected, nights, offers, offer, appliedOffer, standardCents,
    offerChoice: appliedOffer?.key || 'none',
    totalCents: standardCents - (appliedOffer?.discountCents || 0),
    memory: previousStay(seed, state, draft, note, rooms),
    checkin: draft.checkin, checkout: draft.checkout, adults: draft.adults, kids: draft.kids,
    canRequest: draft.role === 'returning' && selected?.id === 'queen' && roomSevenAvailable(state, draft),
    next: !selected && !searchIssue ? nextAvailable(seed, state, draft) : null,
    error: searchIssue, booking: state.bookings.find(booking => booking.id === draft.receipt) || null,
    start, end,
    invitation: note && decision(note) === 'reply' ? { name: note.name, label: note.saved ? 'Saved invitation' : 'Invitation preview' } : null
  };
}

export function quoteTerms(quote) {
  return JSON.stringify([quote.selected?.id, quote.checkin, quote.checkout, quote.adults, quote.kids,
    quote.standardCents, quote.totalCents, quote.offer?.key, quote.offer?.label, quote.offer?.description,
    quote.offer?.costCents, quote.canRequest]);
}

export function bookStay(seed, state, draft, displayed, note = null, id = crypto.randomUUID()) {
  if (!['first', 'returning'].includes(draft.role) || !bookingSources.includes(draft.source) ||
      (draft.source === 'invitation' && (!note || decision(note) !== 'reply'))) {
    return { error: 'That invitation is no longer available.' };
  }
  const previous = state.bookings.find(b => b.id === id);
  if (previous) {
    return previous.role === draft.role && previous.source === draft.source &&
      previous.noteId === (note?.id || null)
      ? { booking: previous } : { error: 'That booking reference is already in use.' };
  }
  const quote = quoteStay(seed, state, draft, note);
  if (!quote.selected || quoteTerms(quote) !== displayed ||
      (draft.requestRoomSeven && !quote.canRequest)) {
    return { error: 'Availability or the offer changed. Review the updated stay before confirming.' };
  }
  const offer = quote.appliedOffer;
  const guest = stayGuest(seed, draft, note);
  const booking = {
    id, roomId: quote.selected.id, roomName: quote.selected.name,
    checkin: draft.checkin, checkout: draft.checkout, nights: quote.nights,
    adults: draft.adults, kids: draft.kids, totalCents: quote.totalCents,
    offerId: offer?.id ?? null, offerLabel: offer?.label || '',
    offerDescription: offer?.description || '', offerCostCents: offer?.costCents || 0,
    roomSeven: draft.requestRoomSeven ? 'requested' : 'none', status: 'confirmed',
    role: draft.role, source: draft.source, guestName: guest.name, guestId: guest.id, preference: draft.preference,
    noteId: note?.id || null, fulfilled: false
  };
  state.bookings.unshift(booking);
  return { booking };
}

function validDealEdit(values) {
  return Number.isInteger(values.minNights) && values.minNights >= 1 && values.minNights <= 30 &&
    Number.isInteger(values.cap) && values.cap >= 1 && values.cap <= 100 &&
    Number.isInteger(values.costCents) && values.costCents >= 0 && values.costCents <= 100000;
}

export function editDeal(state, id, status, values) {
  const deal = state.deals.find(item => item.id === id);
  if (!deal || !['active', 'paused', 'declined'].includes(status)) return 'Offer unavailable.';
  if (status === 'active') {
    if (!validDealEdit(values) || values.cap < uses(state, id)) {
      return 'Enter a valid cost and cap. The cap must cover reservations already holding the perk.';
    }
    const { minNights, cap, costCents } = values;
    Object.assign(deal, { minNights, cap, costCents });
  }
  deal.status = status;
  return '';
}

export function updateStay(state, id, action) {
  const booking = state.bookings.find(item => item.id === id);
  if (!booking || booking.status !== 'confirmed') return 'This booking can no longer be updated.';
  switch (action) {
    case 'confirm-room':
      if (booking.roomSeven !== 'requested' || !roomSevenAvailable(state, booking)) {
        return 'Room Seven is already allocated or no longer requested.';
      }
      booking.roomSeven = 'confirmed';
      break;
    case 'fulfill-perk':
      if (!booking.offerLabel || booking.fulfilled) return 'There is no outstanding perk.';
      booking.fulfilled = true;
      break;
    case 'complete-stay':
      booking.status = 'completed';
      break;
    case 'cancel-booking':
      if (booking.fulfilled) return 'This stay already received its perk.';
      booking.status = 'cancelled';
      break;
    default:
      return 'Unknown booking action.';
  }
  return '';
}
