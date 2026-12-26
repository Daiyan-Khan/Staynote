import { html, announce } from './ui.mjs';
import { refFor } from './model.mjs';
import { applyMemory, bookStay, dateOffset, editDeal, end, freshStays, newSearch, quoteStay, quoteTerms,
  searchError, updateStay } from './stays-model.mjs';
import { staysGuest } from './stays-guest.mjs';
import { staysOwner } from './stays-owner.mjs';

const storageKey = 'staynote:direct-stays:v1';
const draftKey = storageKey + ':search';
const ownerActions = new Set(['confirm-room', 'fulfill-perk', 'complete-stay']);
const searchFields = ['checkin', 'checkout', 'adults', 'kids', 'preference'];

function checkSearchApplied(draft) {
  const form = document.getElementById('stays-search');
  if (!form) return true;
  const fields = new FormData(form);
  if (searchFields.every(name => fields.get(name) === String(draft[name]))) return true;
  form.querySelector('[data-search-error]').textContent = 'Search rooms again to use your updated dates, guests or preference.';
  form.querySelector('button[type="submit"]').focus();
  return false;
}

function proposeDates(draft, lastCheckout, nights) {
  // Prefer a fortnight later. Near the end of the demo calendar, keep the nearest possible date.
  const preferredCheckin = dateOffset(lastCheckout, 14);
  const checkin = dateOffset(preferredCheckin, nights) <= end ? preferredCheckin : lastCheckout;
  const checkout = dateOffset(checkin, nights);
  if (checkout <= end) Object.assign(draft, { checkin, checkout });
}

export function touchesStays(key) {
  return key === null || key === storageKey;
}

export function resetStays() {
  try {
    localStorage.removeItem(storageKey);
    sessionStorage.removeItem(draftKey);
  } catch {
    // The new notes session also invalidates any inaccessible old stay data.
  }
}

function loadStays(epoch, previous, temporary) {
  if (previous?.temporary && previous.epoch === epoch) return previous;
  if (!temporary) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.epoch === epoch && Array.isArray(saved.bookings) &&
          saved.deals?.length === freshStays().deals.length) return saved;
    } catch {
      temporary = true;
    }
  }
  return { epoch, temporary, ...freshStays() };
}

export function createStays(seed, getDemo, render, isTemporary) {
  let state;
  let epoch;
  let drafts = new Map();
  let message = '';
  let displayed;
  let displayedTerms;
  let previousView;

  function read() {
    const demo = getDemo();
    if (epoch !== demo.epoch) {
      drafts = new Map();
      message = '';
      epoch = demo.epoch;
      if (!isTemporary()) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(draftKey));
          if (saved?.epoch === epoch) drafts = new Map(saved.entries);
        } catch {
          // A browser can block session storage while allowing local storage.
        }
      }
    }
    state = loadStays(epoch, state, isTemporary());
  }

  function save() {
    if (state.temporary) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      state.temporary = true;
    }
  }

  function draftFor(route) {
    const key = route.note ? 'invitation/' + route.note.id : route.stayTab;
    if (!drafts.has(key)) {
      const source = route.note ? 'invitation' : undefined;
      const draft = newSearch(route.stayTab === 'first' ? 'first' : 'returning', source);
      if (draft.role === 'returning') {
        const { memory, nights } = quoteStay(seed, state, draft, route.note);
        draft.requestRoomSeven = false;
        if (memory) {
          applyMemory(draft, memory);
          if (memory.checkout >= draft.checkin) proposeDates(draft, memory.checkout, nights);
        }
      }
      drafts.set(key, draft);
    }
    return drafts.get(key);
  }

  function view(route) {
    read();
    const { stayTab, note } = route;
    const viewKey = stayTab + '/' + (note?.id || '');
    if (viewKey !== previousView) message = '';
    previousView = viewKey;
    const owner = stayTab === 'deals' || stayTab === 'bookings';
    const draft = owner ? null : draftFor(route);
    const context = draft && quoteStay(seed, state, draft, note);
    displayed = draft;
    displayedTerms = context && quoteTerms(context);
    const tabs = [
      ['first', 'First visit'], ['returning', 'Returning guest'],
      ['deals', 'Offers'], ['bookings', 'Bookings']
    ];
    if (!state.temporary) {
      try {
        sessionStorage.setItem(draftKey, JSON.stringify({ epoch, entries: [...drafts] }));
      } catch {
        // Keep the current draft available in memory for this page.
      }
    }
    return html`<div class="stays" data-view="${owner ? 'owner' : stayTab}">
      <header class="stays-head">
        <div><a class="text-action" href="#open">Jo’s desk</a>
          <span class="stays-property">${seed.property.name}</span></div>
        <nav aria-label="Direct stays views">
          ${tabs.map(([id, label]) => html`<a href="#stays/${id}" ${stayTab === id ? html`aria-current="page"` : ''}>${label}</a>`)}
        </nav>
      </header>
      ${state.temporary && html`<p class="stays-message">Stays are saved in this tab until reload.</p>`}
      ${message && html`<p class="stays-message" role="status">${message}</p>`}
      ${note && html`<p class="stays-return"><a class="text-action" href="#enquiry/${refFor(seed, note)}">Back to invitation dates</a></p>`}
      ${owner ? staysOwner(seed, state, stayTab) : staysGuest(seed, state, draft, context)}
    </div>`;
  }

  function change(messageText = '', focus = '') {
    message = messageText;
    render(focus);
    announce(messageText);
  }

  function click(route, control) {
    read();
    const { stayTab, note } = route;
    const { stayAction: action, id, room } = control.dataset;
    if (stayTab === 'deals') {
      const status = { 'pause-deal': 'paused', 'decline-deal': 'declined' }[action];
      if (!status) return;
      const issue = editDeal(state, id, status);
      if (!issue) save();
      change(issue || (status === 'paused' ? 'Offer paused.' : 'Offer declined.'), control.id);
      return;
    }
    if (stayTab === 'bookings') {
      if (!ownerActions.has(action)) return;
      const issue = updateStay(state, id, action);
      if (!issue) save();
      change(issue || { 'confirm-room': 'Room Seven confirmed.', 'fulfill-perk': 'Perk recorded.',
        'complete-stay': 'Stay completed.' }[action]);
      return;
    }
    const draft = draftFor(route);
    if (action === 'cancel-booking' && id === draft.receipt) {
      const issue = updateStay(state, id, action);
      if (!issue) save();
      change(issue || 'Mock booking cancelled.');
      return;
    }
    if (action === 'review-stay') {
      document.getElementById('stay-checkout-title')?.focus();
      return;
    }
    if (action === 'edit-dates') {
      document.getElementById('stay-checkin')?.focus();
      return;
    }
    if (action === 'show-return-offers') {
      const offers = document.getElementById('stay-return-offers');
      if (offers) {
        offers.open = true;
        (offers.querySelector('select') || offers.querySelector('summary'))?.focus();
      }
      return;
    }
    if (action === 'rebook-stay') {
      const { memory } = quoteStay(seed, state, draft, note);
      if (memory) {
        applyMemory(draft, memory);
        change('Your room and preferences are prefilled. Check your new dates.', 'stay-checkin');
      }
      return;
    }
    if (action === 'new-search') {
      const lastBooking = state.bookings.find(booking => booking.id === draft.receipt);
      draft.receipt = null;
      if (lastBooking?.status === 'completed') {
        proposeDates(draft, lastBooking.checkout, lastBooking.nights);
        applyMemory(draft, quoteStay(seed, state, draft, note).memory);
      }
      if (!draft.offerChoice) draft.includeOffer = true;
    } else if (action === 'search-family' && stayTab === 'first') {
      Object.assign(draft, newSearch('first', 'search'), { kids: 2, preference: 'none', room: 'family' });
    } else {
      const quote = quoteStay(seed, state, draft, note);
      if (action === 'select-room' && quote.available.includes(room)) {
        draft.room = room;
        if (room !== 'queen') draft.requestRoomSeven = false;
      } else if (action === 'next-dates' && quote.next) {
        Object.assign(draft, quote.next);
      } else return;
    }
    change('', control.id);
  }

  function submit(route, form) {
    const termsBeforeSubmit = displayedTerms;
    const draftBeforeSubmit = displayed;
    read();
    const data = new FormData(form);
    if (route.stayTab === 'deals' && form.classList.contains('stays-deal')) {
      const issue = editDeal(state, form.dataset.id, 'active', {
        minNights: Number(data.get('minNights')),
        cap: Number(data.get('cap')),
        costCents: Math.round(Number(data.get('cost')) * 100)
      });
      if (!issue) save();
      change(issue || 'Offer approved for eligible stays.');
      return;
    }
    if (!['first', 'returning'].includes(route.stayTab)) return;
    const draft = draftFor(route);
    if (form.id === 'stays-search') {
      const updated = { ...draft, checkin: data.get('checkin'), checkout: data.get('checkout'),
        adults: Number(data.get('adults')), kids: Number(data.get('kids')), preference: data.get('preference') };
      const issue = searchError(updated);
      if (issue) {
        message = issue;
        const alert = form.querySelector('[data-search-error]');
        if (alert) alert.textContent = issue;
        else change(issue);
        return;
      }
      Object.assign(draft, updated);
      change('', 'stays-rooms-title');
    } else if (form.id === 'stays-book' && draftBeforeSubmit === draft && !draft.receipt) {
      if (!checkSearchApplied(draft)) return;
      draft.requestRoomSeven = data.has('requestRoomSeven');
      if (draft.role === 'returning') {
        draft.offerChoice = data.get('offerChoice') || 'none';
        draft.includeOffer = draft.offerChoice !== 'none';
      } else {
        draft.includeOffer = data.has('includeOffer');
      }
      const result = bookStay(seed, state, draft, termsBeforeSubmit, route.note);
      if (result.error) {
        change(result.error, 'stays-confirm');
        return;
      }
      draft.receipt = result.booking.id;
      save();
      change('Mock booking confirmed.');
    }
  }

  function chooseOffer(route, field) {
    if (route.stayTab !== 'returning') return;
    const draft = draftFor(route);
    if (!checkSearchApplied(draft)) {
      field.value = quoteStay(seed, state, draft, route.note).offerChoice;
      return;
    }
    const roomRequest = document.getElementById('stays-book')?.elements.namedItem('requestRoomSeven');
    if (roomRequest) draft.requestRoomSeven = roomRequest.checked;
    draft.offerChoice = field.value;
    draft.includeOffer = field.value !== 'none';
    draft.offersOpen = true;
    change('', field.id);
  }

  return { view, click, submit, chooseOffer };
}
