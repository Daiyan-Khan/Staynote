import { html, icon } from './ui.mjs';
import { dollars } from './rules.mjs';

const dayLabel = new Intl.DateTimeFormat('en-AU', {
  weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC'
});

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

function arrival(seed, draft, context) {
  const returning = draft.role === 'returning';
  const invitation = context.invitation;
  const guest = invitation?.name || seed.notes.find(note => note.id === seed.defaultId)?.name || '';
  const greeting = guest.trim().split(/\s+/)[0];
  return html`<header class="stay-guest-hero">
    <img src="./assets/motel.svg" alt="">
    <div class="stay-guest-intro">
      <p class="stay-guest-property">${seed.property.name} · ${seed.property.city}</p>
      <h2>${returning && greeting ? 'Welcome back, ' + greeting : 'Find your stay'}</h2>
      <p>${returning
        ? invitation?.label
          ? invitation.label + ' · Choose dates for your next stay.'
          : 'Choose your dates and ask Jo about Room Seven.'
        : 'Compare rooms and find a direct offer for your stay.'}</p>
    </div>
  </header>`;
}

function options(values, selection) {
  return values.map(([value, label]) => html`<option value="${value}"
    ${value === selection && html`selected`}>${label}</option>`);
}

function staySearch(draft, context) {
  return html`<section class="stay-guest-panel stay-search-panel" aria-labelledby="stay-count-title">
    <div class="stay-guest-section-heading">
      <h2 id="stay-count-title">Your dates</h2>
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
          ${options([['none', 'No preference'], ['cafes', 'Local cafés'], ['late', 'Late checkout']], draft.preference)}
        </select>
      </label>
      <div class="stay-guest-full"><button class="button primary stay-guest-button" type="submit">Search rooms</button></div>
    </form>
  </section>`;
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

function roomResults(context) {
  const rooms = context.rooms.filter(room => context.available.includes(room.id));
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
  const standardCents = room.nightlyCents * context.nights;
  const discountCents = offer?.discountCents ?? Math.max(0, standardCents - context.totalCents);
  return html`<section class="stay-guest-panel stay-checkout" aria-labelledby="stay-checkout-title">
    <h2 id="stay-checkout-title" tabindex="-1">Review your stay</h2>
    <dl class="stay-guest-summary">
      <div><dt>Room</dt><dd>${room.name}</dd></div>
      <div><dt>Dates</dt><dd>${stayDates(draft)}</dd></div>
      <div><dt>Guests</dt><dd>${describeParty(draft)}</dd></div>
    </dl>
    <form id="stays-book">
      ${context.canRequest && html`<label class="stay-guest-check">
        <input type="checkbox" name="requestRoomSeven" ${draft.requestRoomSeven && html`checked`}>
        <span><strong>Request Room Seven</strong><span>Jo needs to confirm the room separately.</span></span>
      </label>`}
      ${offer && html`<label class="stay-guest-check stay-guest-perk">
        <input type="checkbox" name="includeOffer" ${draft.includeOffer && html`checked`}>
        <span><strong>${offer.label}</strong><span>${offer.description}</span></span>
      </label>`}
      <dl class="stay-guest-summary stay-guest-total">
        ${discountCents > 0 && html`<div><dt>Without the offer</dt><dd>${dollars(standardCents)} AUD</dd></div>`}
        <div><dt>${discountCents > 0 ? 'With the offer' : 'Total'}</dt>
          <dd>${dollars(standardCents - discountCents)} AUD</dd></div>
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
      <h2 id="stay-receipt-title" tabindex="-1">${title}</h2>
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
  return html`<section class="stay-guest" aria-label="Find and book a stay">
    ${arrival(seed, draft, context)}
    <div class="stay-guest-layout">
      <div class="stay-guest-results">
        ${staySearch(draft, context)}
        ${draft.role === 'first' && searchExample()}
        ${roomResults(context)}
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
