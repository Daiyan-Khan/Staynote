import { html } from './ui.mjs';
import { dollars } from './rules.mjs';
import { roomSevenAvailable, uses } from './stays-model.mjs';

const dealStatus = {
  pending: 'Suggested',
  active: 'Active',
  paused: 'Paused',
  declined: 'Declined'
};

const bookingStatus = {
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed'
};

const audience = {
  all: 'Any guest',
  returning: 'Returning guests',
  family: 'Guests booking with children'
};

const preferences = {
  cafes: 'Local cafés',
  late: 'Late checkout'
};

const sources = {
  search: 'Simulated search',
  'saved-link': 'Saved return link',
  invitation: 'Staynote invitation',
  direct: 'Direct booking'
};

const dateFormat = new Intl.DateTimeFormat('en-AU', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

function dateLabel(date) {
  return dateFormat.format(new Date(date + 'T00:00:00Z'));
}

function countLabel(count, singular) {
  return count + ' ' + singular + (count === 1 ? '' : 's');
}

function badge(label, state) {
  return html`<span class="stay-status" data-status="${state}">${label}</span>`;
}

function estimate(seed, deal, claimed) {
  const { nightlyCents, commissionPercent } = seed.property;
  const available = Math.max(0, deal.cap - claimed);
  const spend = available * deal.costCents;
  if (!available) return html`<p>No places left at the current cap.</p>`;
  if (!spend) return html`<p>No fulfilment cost for the remaining places.</p>`;

  const fee = Math.round(nightlyCents * commissionPercent / 100) * deal.minNights;
  const switches = fee ? Math.ceil(spend / fee) : Infinity;
  return html`<p><strong>${dollars(spend)}</strong> if all ${countLabel(available, 'remaining place')} are used.</p>
    <p>${switches <= available
      ? html`<strong>${switches} of ${available}</strong> would need to switch from a booking site to cover that cost.`
      : 'Even if every guest switches at the minimum stay, the avoided fees would not cover this cost.'}</p>`;
}

function dealCard(seed, deal, state) {
  const claimed = uses(state, deal.id);
  const heading = 'stays-deal-' + deal.id;
  const primaryLabel = {
    pending: 'Approve offer',
    active: 'Save changes',
    paused: 'Resume offer',
    declined: 'Approve offer'
  }[deal.status];

  return html`<article class="stay-owner-card" aria-labelledby="${heading}">
    <div class="stay-owner-card-head">
      <h3 id="${heading}">${deal.label}</h3>
      ${badge(dealStatus[deal.status], deal.status)}
    </div>
    <p class="muted">${deal.description}</p>
    <p class="stay-deal-reason">${deal.reason}</p>

    <dl class="stay-owner-facts">
      <div><dt>Eligible guests</dt><dd>${audience[deal.role]}${preferences[deal.preference]
        && html` · ${preferences[deal.preference]}`}</dd></div>
      <div><dt>Bookings with this offer</dt><dd>${claimed} of ${deal.cap}</dd></div>
    </dl>

    <div class="stay-estimate" aria-label="Break-even estimate for current terms">
      ${estimate(seed, deal, claimed)}
    </div>

    <form class="stays-deal" data-id="${deal.id}" aria-label="Edit ${deal.label}">
      <div class="stay-deal-fields">
        <label>Min. nights <input name="minNights" type="number" min="1" max="30" step="1"
          value="${deal.minNights}" required></label>
        <label>Booking cap <input name="cap" type="number" min="${Math.max(1, claimed)}" max="100" step="1"
          value="${deal.cap}" required></label>
        <label>Cost per stay (AUD) <input name="cost" type="number" min="0" max="1000" step="0.01"
          value="${(deal.costCents / 100).toFixed(2)}" required></label>
      </div>
      <div class="buttons stay-owner-actions">
        <button class="button primary" name="operation" value="approve" type="submit">${primaryLabel}</button>
        ${deal.status === 'active' && html`<button class="text-action" type="button"
          data-stay-action="pause-deal" data-id="${deal.id}">Pause</button>`}
        ${(deal.status === 'pending' || deal.status === 'paused') && html`<button class="text-action"
          type="button" data-stay-action="decline-deal" data-id="${deal.id}">Decline</button>`}
      </div>
    </form>
  </article>`;
}

function offers(seed, state) {
  const { nightlyCents, commissionPercent } = seed.property;
  return html`<section aria-labelledby="stays-offer-heading">
    <h2 id="stays-offer-heading">Offer recommendations</h2>
    <p class="stay-owner-intro muted">Break-even estimates use ${dollars(nightlyCents)} per night
      and a ${commissionPercent}% booking-site fee at the minimum stay. Only a guest who switches
      from a booking site saves Jo that fee.</p>
    <div class="stay-offer-grid">${state.deals.map(deal => dealCard(seed, deal, state))}</div>
  </section>`;
}

function bookingCard(booking, bookings) {
  const open = booking.status === 'confirmed';
  const roomRequested = booking.roomSeven === 'requested';
  const conflict = open && roomRequested && !roomSevenAvailable({ bookings }, booking);
  const perkState = booking.status === 'cancelled' ? 'Released' :
    booking.fulfilled ? 'Provided' : open ? 'To provide' : 'Unused';
  const source = sources[booking.source] ? html` · ${sources[booking.source]}` : '';
  return html`<article class="stay-owner-card stay-booking-card">
    <div class="stay-owner-card-head">
      <h3>${booking.guestName}</h3>
      ${badge(bookingStatus[booking.status], booking.status)}
    </div>
    <p class="muted">${booking.id} · ${booking.role === 'returning' ? 'Returning guest' : 'First visit'}${source}</p>
    <dl class="stay-owner-facts stay-booking-facts">
      <div><dt>Room</dt><dd>${booking.roomName} · ${countLabel(booking.adults, 'adult')}
        ${booking.kids > 0 && html` · ${booking.kids} ${booking.kids === 1 ? 'child' : 'children'}`}</dd></div>
      <div><dt>Dates</dt><dd>${dateLabel(booking.checkin)} – ${dateLabel(booking.checkout)}</dd></div>
      <div><dt>Booking total</dt><dd>${dollars(booking.totalCents)} AUD · ${countLabel(booking.nights, 'night')}</dd></div>
      ${booking.status !== 'cancelled' && booking.roomSeven !== 'none' && html`<div><dt>Room Seven</dt>
        <dd>${booking.roomSeven === 'confirmed' ? 'Confirmed' : !open ? 'Not allocated' : conflict
          ? 'Unavailable for these dates' : 'Requested'}</dd></div>`}
      ${booking.offerLabel && html`<div><dt>${booking.offerId ? 'Offer' : 'Invitation perk'}</dt>
        <dd>${booking.offerLabel} · ${perkState}
          ${booking.status !== 'cancelled' && html` · ${dollars(booking.offerCostCents)} fulfilment cost`}</dd></div>`}
    </dl>
    ${open && html`<div class="buttons stay-owner-actions">
      ${roomRequested && !conflict && html`<button class="button secondary" type="button"
        data-stay-action="confirm-room" data-id="${booking.id}">Confirm Room Seven</button>`}
      ${booking.offerLabel && !booking.fulfilled && html`<button class="button secondary" type="button"
        data-stay-action="fulfill-perk" data-id="${booking.id}">Mark perk provided</button>`}
      <button class="button secondary" type="button" data-stay-action="complete-stay"
        data-id="${booking.id}">Complete stay</button>
    </div>`}
  </article>`;
}

function bookingsView(bookings) {
  const confirmed = bookings.filter(booking => booking.status === 'confirmed');
  const completed = bookings.filter(booking => booking.status === 'completed');
  const usable = [...confirmed, ...completed];
  const nightCount = usable.reduce((total, booking) => total + booking.nights, 0);
  const completedRevenue = completed.reduce((total, booking) => total + booking.totalCents, 0);
  const suppliedPerks = completed.reduce((total, booking) =>
    total + (booking.fulfilled ? booking.offerCostCents : 0), 0);
  return html`<section aria-labelledby="stays-booking-heading">
    <h2 id="stays-booking-heading">Guest bookings</h2>
    <dl class="stay-booking-summary">
      <div><dt>Confirmed</dt><dd>${confirmed.length}</dd></div>
      <div><dt>Completed</dt><dd>${completed.length}</dd></div>
      <div><dt>Room nights</dt><dd>${nightCount}</dd></div>
      <div><dt>Completed revenue after perks</dt><dd>${dollars(completedRevenue - suppliedPerks)} AUD</dd></div>
    </dl>
    ${completed.length > 0 && html`<p class="stay-owner-intro muted">${dollars(suppliedPerks)} in provided perks
      on completed stays. Excludes other operating costs.</p>`}
    ${bookings.length ? html`<div class="stay-booking-list">
      ${bookings.map(booking => bookingCard(booking, bookings))}
    </div>` : html`<div class="stay-owner-card stay-owner-empty">
      <h3>No bookings yet</h3>
      <p class="muted">A confirmed demo booking will appear here for Jo to manage.</p>
      <a class="text-action" href="#stays/first">Try booking a stay</a>
    </div>`}
  </section>`;
}

export function staysOwner(seed, state, tab) {
  const showBookings = tab === 'bookings';
  return html`<main class="stays-owner">
    <div class="stay-owner-head">
      <div><h1 tabindex="-1">Direct stays</h1><p class="muted">${seed.property.name} · Demo only</p></div>
    </div>
    ${showBookings ? bookingsView(state.bookings) : offers(seed, state)}
  </main>`;
}
