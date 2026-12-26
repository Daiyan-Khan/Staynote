import { html, icon } from './ui.mjs';
import { dollars } from './rules.mjs';

const dayLabel = new Intl.DateTimeFormat('en-AU', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'
});
const previousDayLabel = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});
const preferences = [['none', 'No preference'], ['cafes', 'Local cafés'], ['late', 'Late checkout']];

function displayDay(isoDate) {
  return dayLabel.format(new Date(isoDate + 'T12:00:00Z'));
}

function stayDates(stay) {
  return displayDay(stay.checkin) + ' – ' + displayDay(stay.checkout);
}

function plural(count, singular, pluralForm = singular + 's') {
  return count + ' ' + (count === 1 ? singular : pluralForm);
}

function describeParty({ adults, kids }) {
  return plural(adults, 'adult') + (kids ? ' · ' + plural(kids, 'child', 'children') : '');
}

function firstArrival(seed) {
  return html`<header class="stay-first-hero">
    <img class="stay-first-image" src="./assets/stay-motel.webp" alt="">
    <div class="stay-first-copy">
      <p class="stay-kicker">${seed.property.name} · ${seed.property.city}, Victoria</p>
      <h1 tabindex="-1">Book a stay in ${seed.property.city}</h1>
      <p>Find a room for two or bring the whole family. See the full price for your dates.</p>
    </div>
  </header>`;
}

function pastStay(memory) {
  const room = memory.roomSeven ? 'Room Seven' : memory.roomName;
  const preference = preferences.find(([id]) => id === memory.preference)?.[1];
  const facts = [
    ...(memory.roomSeven ? [memory.roomName] : []),
    ...(preference && memory.preference !== 'none' ? ['Prefers ' + preference.toLowerCase()] : []),
    ...(memory.amenities || []).map(amenity => amenity + ' last time')
  ];
  const dateRange = previousDayLabel.formatRange(
    new Date(memory.checkin + 'T12:00:00Z'), new Date(memory.checkout + 'T12:00:00Z'));
  return html`<aside class="stay-memory-card" aria-labelledby="stay-memory-title">
    ${memory.image && html`<img class="stay-memory-image" src="${memory.image}" alt="">`}
    <div class="stay-memory-copy">
      <p class="stay-kicker">Your last stay</p>
      <h2 id="stay-memory-title">${room}</h2>
      <p>${dateRange} · ${describeParty(memory)}</p>
      ${facts.length > 0 && html`<ul class="stay-memory-facts">${facts.map(fact => html`<li>${fact}</li>`)}</ul>`}
      <div class="stay-memory-actions">
        <button class="button primary" type="button" data-stay-action="rebook-stay" aria-controls="stays-search">
          ${memory.roomSeven ? 'Ask for Room Seven again' : 'Rebook ' + memory.roomName}
        </button>
        ${memory.roomSeven && html`<p class="small muted">Jo will confirm the specific room.</p>`}
        <button class="text-action" type="button" data-stay-action="edit-dates" aria-controls="stays-search">Choose different dates</button>
      </div>
    </div>
  </aside>`;
}

function returningArrival(seed, context) {
  const { memory, invitation } = context;
  const guest = invitation?.name || memory?.guestName || seed.notes.find(note => note.id === seed.defaultId)?.name || '';
  const greeting = guest.trim().split(/\s+/)[0];
  return html`<header class="stay-homecoming">
    <div class="stay-welcome-note">
      <p class="stay-kicker">A note from ${seed.property.owner}</p>
      <h1 tabindex="-1">${greeting ? 'Welcome back, ' + greeting : 'Welcome back'}</h1>
      <p>${memory
        ? 'It’ll be lovely to see you again. I’ve saved your last stay details to make booking easier.'
        : 'It’ll be lovely to have you back in ' + seed.property.city + '. Let’s find a room for your next visit.'}</p>
      <div class="stay-note-signoff">
        <p class="stay-note-signature">See you soon, ${seed.property.owner}</p>
        <button class="text-action" type="button" data-stay-action="show-return-offers"
          aria-controls="stay-return-offers">See return offers</button>
      </div>
      ${invitation && html`<p class="small muted">${invitation.label}</p>`}
      ${!memory && html`<div class="stay-section-actions">
        <button class="button primary" type="button" data-stay-action="edit-dates" aria-controls="stays-search">Choose your dates</button>
      </div>`}
    </div>
    ${memory ? pastStay(memory)
      : html`<img class="stay-memory-image" src="./assets/stay-motel.webp" alt="The motel courtyard in the afternoon sun">`}
  </header>`;
}

function options(values, selection) {
  return values.map(([value, label]) => html`<option value="${value}"
    ${value === selection && html`selected`}>${label}</option>`);
}

function staySearch(draft, context) {
  return html`<section class="stay-guest-panel stay-search-panel" aria-labelledby="stay-count-title">
    <div class="stay-guest-section-heading">
      <h2 id="stay-count-title">${draft.role === 'returning' ? 'Dates for your return' : 'Your dates'}</h2>
      ${context.nights > 0 && html`<span class="stay-guest-count">${plural(context.nights, 'night')}</span>`}
    </div>
    <form id="stays-search" class="stay-guest-fields">
      <p class="stay-guest-full error" data-search-error role="alert">${context.error}</p>
      <label for="stay-checkin">Check-in
        <input id="stay-checkin" name="checkin" type="date" min="${context.start}" max="${context.end}"
          value="${draft.checkin}" required>
      </label>
      <label for="stay-checkout">Check-out
        <input id="stay-checkout" name="checkout" type="date" min="${context.start}" max="${context.end}"
          value="${draft.checkout}" required>
      </label>
      <label for="stay-adults">Adults
        <select id="stay-adults" name="adults">${options([1, 2, 3, 4].map(n => [n, n]), draft.adults)}</select>
      </label>
      <label for="stay-kids">Children
        <select id="stay-kids" name="kids">${options([0, 1, 2, 3].map(n => [n, n]), draft.kids)}</select>
      </label>
      <label for="stay-preference" class="stay-guest-full">What matters for this stay? <span class="muted">Optional</span>
        <select id="stay-preference" name="preference">
          ${options(preferences, draft.preference)}
        </select>
      </label>
      <div class="stay-guest-full"><button class="button primary stay-guest-button" type="submit">Search rooms</button></div>
    </form>
  </section>`;
}

function returnOffers(draft, context) {
  const list = context.offers || [];
  const selected = context.offerChoice || 'none';
  return html`<details class="stay-return-offers" id="stay-return-offers" ${draft.offersOpen && html`open`}>
    <summary class="stay-offer-heading">
      <span>Offers for your return</span>
      <span class="stay-offer-choice">${context.offer?.label || 'Standard rate'} ${icon('down')}</span>
    </summary>
    <div class="stay-offer-description">
      ${list.length ? html`
        <label for="stay-offer-choice">Choose one offer for this stay</label>
        <select id="stay-offer-choice" name="offerChoice" form="stays-book" aria-describedby="stay-offer-summary">
          ${options([['none', 'Standard rate · No offer'], ...list.map(offer => [offer.key, offer.label])], selected)}
        </select>
        <p id="stay-offer-summary" class="muted">${context.offer?.description || 'Keep the regular rate, with no added perk.'}</p>
      ` : html`<p>${context.selected
        ? 'The standard rate is available for this stay.'
        : 'Choose available dates to check for return offers.'}</p>`}
    </div>
  </details>`;
}

function searchExample() {
  return html`<details class="stay-search-example">
    <summary>Try a simulated AI search ${icon('down')}</summary>
    <div>
      <p>“Where can a family of four stay in Bendigo for two nights?”</p>
      <p>Try the sample search to find rooms that fit four guests.</p>
      <button class="button secondary" type="button" data-stay-action="search-family">Search as a family</button>
    </div>
  </details>`;
}

function roomCard(room, nights, isSelected) {
  return html`<article class="stay-room${isSelected ? ' stay-room-selected' : ''}">
    ${room.image && html`<img src="${room.image}" alt="" loading="lazy">`}
    <div class="stay-room-info">
      <h3>${room.name}</h3>
      <p class="stay-room-facts">${room.beds} · Sleeps ${room.capacity}</p>
      <p class="stay-room-description muted">${room.description}</p>
      <div class="stay-room-bottom">
        <div class="stay-room-rate">
          <strong>${dollars(room.nightlyCents * nights)}</strong>
          <span class="muted">${plural(nights, 'night')} · ${dollars(room.nightlyCents)} / night</span>
        </div>
        <button class="button secondary" id="stay-select-${room.id}" type="button"
          data-stay-action="select-room" data-room="${room.id}"
          aria-pressed="${String(isSelected)}" aria-label="Select ${room.name}">
          ${isSelected ? html`${icon('check')} Selected` : 'Choose room'}
        </button>
      </div>
    </div>
  </article>`;
}

function roomResults(context, returning) {
  const rooms = context.rooms.filter(room => context.available.includes(room.id));
  if (returning && context.memory && rooms.length) {
    return html`<details class="stay-alternative-rooms" ${context.selected?.id !== context.memory.roomId && html`open`}>
      <summary id="stays-rooms-title">Compare available rooms <span class="muted">${plural(rooms.length, 'room')} ${icon('down')}</span></summary>
      <div class="stay-room-results">
        ${rooms.map(room => roomCard(room, context.nights, context.selected?.id === room.id))}
      </div>
    </details>`;
  }
  return html`<section class="stay-room-results" aria-labelledby="stays-rooms-title">
    <div class="stay-guest-section-heading">
      <h2 id="stays-rooms-title" tabindex="-1">${rooms.length ? 'Choose a room' : 'No rooms for this stay'}</h2>
      ${rooms.length > 0 && html`<span class="stay-guest-count">${plural(rooms.length, 'room')}</span>`}
    </div>
    ${rooms.length
      ? rooms.map(room => roomCard(room, context.nights, context.selected?.id === room.id))
      : html`<div class="stay-guest-panel stay-no-room">
        <p>${context.next ? 'Try the next available dates with your current party.' : 'Try different dates or a smaller party.'}</p>
        ${context.next && html`<button class="button secondary" type="button" data-stay-action="next-dates">
          ${stayDates(context.next)}
        </button>`}
      </div>`}
  </section>`;
}

function stayCheckout(draft, context) {
  const room = context.selected;
  if (!room) return null;
  const offer = context.offer;
  const returning = draft.role === 'returning';
  const standardCents = context.standardCents ?? room.nightlyCents * context.nights;
  const discountCents = offer?.discountCents ?? Math.max(0, standardCents - context.totalCents);
  return html`<section class="stay-guest-panel stay-checkout" aria-labelledby="stay-checkout-title">
    <h2 id="stay-checkout-title" tabindex="-1">Review your stay</h2>
    <dl class="stay-guest-summary">
      <div><dt>Room</dt><dd>${room.name}</dd></div>
      <div><dt>Dates</dt><dd>${stayDates(draft)}</dd></div>
      <div><dt>Guests</dt><dd>${describeParty(draft)}</dd></div>
      ${returning && offer && html`<div><dt>Offer</dt><dd>${offer.label}</dd></div>`}
    </dl>
    <form id="stays-book">
      ${returning && context.memory?.roomSeven && room.id === 'queen' && !context.canRequest &&
        html`<p class="small muted">Room Seven is already allocated for these dates. You can still book another Garden Queen.</p>`}
      ${context.canRequest && html`<label class="stay-guest-check">
        <input type="checkbox" name="requestRoomSeven" ${draft.requestRoomSeven && html`checked`}>
        <span><strong>Request Room Seven</strong><span>Jo needs to confirm the room separately.</span></span>
      </label>`}
      ${!returning && offer && html`<label class="stay-guest-check stay-guest-perk">
        <input type="checkbox" name="includeOffer" ${draft.includeOffer && html`checked`}>
        <span><strong>${offer.label}</strong><span>${offer.description}</span></span>
      </label>`}
      <dl class="stay-guest-summary stay-guest-total">
        ${discountCents > 0 && html`<div><dt>Without the offer</dt><dd>${dollars(standardCents)} AUD</dd></div>`}
        <div><dt>Total</dt><dd>${dollars(context.totalCents)} AUD</dd></div>
      </dl>
      <p class="small muted">${offer ? 'All required charges included.' : 'Standard rate · All required charges included.'}</p>
      <button class="button primary stay-guest-button" id="stays-confirm" type="submit">Confirm demo booking</button>
      <p class="small muted">No payment is taken. You can cancel this mock booking until Jo records the perk or completes the stay.</p>
    </form>
  </section>`;
}

function receipt(seed, booking) {
  const cancelled = booking.status === 'cancelled';
  const completed = booking.status === 'completed';
  const title = cancelled ? 'Booking cancelled' : completed ? 'Stay completed' : 'Demo booking confirmed';
  const roomSeven = booking.roomSeven === 'confirmed'
    ? 'Confirmed by Jo' : completed ? 'Not allocated' : 'Requested · Awaiting Jo';
  const message = cancelled
    ? 'Your mock reservation has been released.'
    : completed
      ? 'Thanks for staying at ' + seed.property.name + '.'
      : 'This reservation is saved in your browser’s demo.';
  return html`<div class="stay-receipt-wrap">
    <section class="stay-guest-panel stay-receipt" aria-labelledby="stay-receipt-title">
      <div class="stay-receipt-icon">${icon(cancelled ? 'alert' : 'check')}</div>
      <h1 id="stay-receipt-title" tabindex="-1">${title}</h1>
      <p class="stay-receipt-reference">${booking.id} · ${seed.property.name}</p>
      <p class="muted">${message}</p>
      <dl class="stay-guest-summary">
        <div><dt>Guest</dt><dd>${booking.guestName}</dd></div>
        <div><dt>Room</dt><dd>${booking.roomName}</dd></div>
        <div><dt>Dates</dt><dd>${stayDates(booking)}</dd></div>
        <div><dt>Guests</dt><dd>${describeParty(booking)}</dd></div>
        ${!cancelled && booking.roomSeven !== 'none' && html`<div><dt>Room Seven</dt><dd>${roomSeven}</dd></div>`}
        ${!cancelled && booking.offerLabel && html`<div><dt>Offer</dt><dd>${booking.offerLabel}
          ${booking.fulfilled && html` · Provided`}</dd></div>`}
        <div class="stay-guest-receipt-total"><dt>${cancelled ? 'Balance' : 'Stay total'}</dt>
          <dd>${dollars(cancelled ? 0 : booking.totalCents)} AUD</dd></div>
      </dl>
      <div class="buttons">
        ${completed && html`<a class="button primary" href="#guest">Leave Jo a checkout note</a>`}
        <button class="button ${completed ? 'secondary' : 'primary'}" type="button"
          data-stay-action="new-search">Find another stay</button>
        ${booking.status === 'confirmed' && !booking.fulfilled && html`
          <button class="text-action" type="button" data-stay-action="cancel-booking"
            data-id="${booking.id}">Cancel demo booking</button>`}
      </div>
    </section>
  </div>`;
}

export function staysGuest(seed, state, draft, context) {
  if (context.booking) return receipt(seed, context.booking);
  const returning = draft.role === 'returning';
  return html`<section class="stay-guest stay-guest--${returning ? 'returning' : 'first'}" aria-label="Find and book a stay">
    ${returning ? returningArrival(seed, context) : firstArrival(seed)}
    ${returning && returnOffers(draft, context)}
    <div class="stay-guest-layout">
      <div class="stay-guest-results">
        ${staySearch(draft, context)}
        ${!returning && searchExample()}
        ${roomResults(context, returning)}
      </div>
      ${stayCheckout(draft, context)}
    </div>
    ${context.selected && html`<div class="stay-mobile-review">
      <div><strong>${dollars(context.totalCents)} AUD</strong>
        <span>${context.selected.name} · ${plural(context.nights, 'night')}</span></div>
      <button class="button primary" type="button" data-stay-action="review-stay">Review stay</button>
    </div>`}
  </section>`;
}
