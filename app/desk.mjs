import { html, icon, keys } from './ui.mjs';
import { hasPermission, canCompare, comparison, decision, suggestion, dollars, rewardLine } from './rules.mjs';
import { refFor, messageFor } from './model.mjs';

function header(property) {
  return html`<header class="masthead">
    <div class="mast-inner">
      <div class="brand"><span class="wordmark">Staynote</span>${keys}</div>
      <span class="property">${property.name}</span>
      <nav aria-label="Demo navigation">
        <a href="#guest">${icon('qr')} Guest view</a>
        <a class="stays-entry" href="#stays/first">Direct stays</a>
        <details id="demo">
          <summary>Demo ${icon('down')}</summary>
          <div class="menu">
            <h2>Demo data</h2>
            <p>All guests and bookings are fictional. Suggestions use simple demo rules. No live AI, emails or bookings.</p>
            <p>Guest view simulates checkout. Anyone using this browser can see these notes. Use sample details only.</p>
            <button class="text-action" data-action="reset">${icon('reset')} Reset sample data</button>
          </div>
        </details>
        <span class="user" aria-label="${property.owner}, motel owner">${property.owner[0]}</span>
      </nav>
    </div>
  </header>`;
}

export function noteList(seed, notes, selected, status) {
  const open = notes.filter(note => note.status === 'open').length;
  const list = notes.filter(note => note.status === status);
  const tabs = [['open', 'Open', open], ['reviewed', 'Reviewed', notes.length - open]];
  return html`<aside class="inbox" aria-label="Guest notes">
    <div class="inbox-header">
      <h2 tabindex="-1" id="list-title">Guest notes</h2>
      <nav class="segments filters" aria-label="Filter guest notes">
        ${tabs.map(([key, label, count]) => html`<a href="#${key}"
          ${key === status && html`aria-current="page"`}>${label} <span>${count}</span></a>`)}
      </nav>
    </div>
    ${list.length ? html`<ul class="notes">
      ${list.map(note => {
        const initials = note.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
        const question = note.text.match(/(?:^|[.!]\s+)([^.!?]+\?)$/);
        const ref = refFor(seed, note);
        return html`<li><a id="row-${ref}" class="row" href="#note/${ref}"
            ${note === selected && html`aria-current="true"`}>
          <span class="initials" aria-hidden="true">${initials}</span>
          <span class="row-copy"><strong>${note.name}</strong> <span>${question?.[1] || note.text}</span></span>
        </a></li>`;
      })}
    </ul>` : html`<div class="empty-list">
       <h3>${status === 'open' ? 'All caught up' : 'No reviewed notes yet'}</h3>
       <p class="muted">${status === 'open' ? 'You can reopen a note at any time.' : 'Notes you finish will appear here.'}</p>
       <a class="text-action" href="${status === 'open' ? '#reviewed' : '#open'}">
       ${status === 'open' ? 'View reviewed notes' : 'View open notes'} ${icon('arrow')}</a>
    </div>`}
  </aside>`;
}

export function permission(note) {
  const optedIn = hasPermission(note);
  return html`<span class="permission">
    <span class="permission-icon">${icon(optedIn ? 'check' : 'note')}</span>
    ${optedIn ? 'Invitations welcome' : 'Feedback only'}</span>`;
}

function detail(seed, note, where) {
  const visit = { first: 'First visit', returning: 'Returning guest', unknown: 'Visit history unknown' };
  const channel = { direct: 'Booked direct', site: 'Booking site', unknown: 'Booking route unknown' };
  return html`
    <a class="mobile-back text-action" href="#${note.status}">${icon('back')} Guest notes</a>
    <h1 tabindex="-1">${note.name}</h1>
    <div class="facts">${permission(note)}
      <span>${visit[note.visit]} · ${channel[note.channel]}</span></div>
    <blockquote><span aria-hidden="true">“</span>${note.text}</blockquote>
    ${note.status === 'open' ? nextStep(seed, note, where) : reviewed(seed, note, where)}`;
}

export function desk(seed, notes, route, editor, where = 'on this device') {
  const { note, status, view } = route;
  return html`${header(seed.property)}
    <div class="workspace ${view === 'list' ? 'show-list' : 'show-detail'}">
      ${noteList(seed, notes, note, status)}
      ${note ? html`<main class="sheet">${editor || detail(seed, note, where)}</main>` : html`
        <main class="empty-sheet"><div>${keys}<h1 tabindex="-1">${status === 'open' ? 'No open notes' : 'No reviewed notes'}</h1></div></main>`}
    </div>`;
}

function calculator(seed, note) {
  const choice = messageFor(seed, note).offer;
  const { rate, cost, fee, baseline, direct, difference } = comparison(seed, note.channel, choice);
  const loss = difference < 0;
  const amount = dollars(Math.abs(difference));
  return html`<fieldset class="offers">
    <legend class="sr-only">Compare incentives for one night</legend>
    <div class="segments">
      ${seed.offers.map(offer => html`<label>
        <input type="radio" name="offer" id="offer-${offer.id}" value="${offer.id}"
          ${choice === offer.id && html`checked`}>${offer.label}
      </label>`)}
    </div>
  </fieldset>
  <div class="calculation" aria-live="polite" aria-atomic="true">
    <div class="price">
      <span>${dollars(rate)} room</span>
      <span class="small muted">One night · ${seed.property.currency} · ${seed.property.commissionPercent}% site fee · Before other costs</span>
    </div>
    <dl class="receipt">
      <div><dt>Via booking site</dt><dd>${dollars(baseline)}</dd></div>
      <div><dt>Direct</dt><dd>${dollars(direct)}</dd></div>
      <div class="${loss && 'loss'}"><dt>Difference</dt><dd>${dollars(difference, true)}</dd></div>
    </dl>
    ${choice === 'none' && html`<p class="assumption muted">If ${note.name.split(' ')[0]} switches to direct, you keep the ${dollars(fee)} site fee.</p>`}
    ${loss && html`<div class="warning">${icon('alert')}<p>You’d give up ${dollars(cost)} to save a ${dollars(fee)} fee. That leaves you ${amount} behind.</p></div>`}
    ${choice === 'coffee' && html`<p class="perk-note">A breakfast voucher for two costs ${dollars(cost)}. Two for guests who’d book direct anyway erase one ${amount} gain.</p>`}
  </div>`;
}

function nextStep(seed, note, where) {
  const kind = decision(note);
  const reply = suggestion(seed, note);
  const review = html`<button data-action="review" class="${reply || (kind === 'service' && !note.followUp) ? 'text-action' : 'button primary'}">
    ${icon('check')} Mark reviewed</button>`;
  const flag = !note.followUp && (note.flagged || kind !== 'service') && html`
    <button class="text-action flag" data-action="flag" id="flag">${icon('flag')} ${note.flagged ? 'Remove flag' : 'Flag a problem'}</button>`;
  if (reply) {
    return html`<section class="decision">
      <div class="recommendation">
        <div><h2>Suggested reply</h2>
          <h3>${reply.title}</h3><p>${reply.reason}</p>
        </div>${keys}
      </div>
      ${canCompare(note) && calculator(seed, note)}
      <div class="sheet-actions">
        ${flag}${review}
        <a class="button primary" id="review-reply" href="#reply/${refFor(seed, note)}">Review reply ${icon('arrow')}</a>
      </div>
    </section>`;
  }
  const problem = kind === 'service';
  return html`<section class="decision">
    <div class="recommendation">
      <div><h2>${problem ? 'Review the problem first' : 'Keep the feedback'}</h2>
      ${problem ? html`<h3>${note.flagged ? 'You flagged this note' : /heater/i.test(note.text) ? 'Check the heater' : 'Check what went wrong'}</h3>
        <p>Take care of the issue before considering a return visit. Record a task for Jo without contacting the guest.</p>`
        : html`<p>${note.visit === 'first' && note.channel === 'site'
          ? 'The booking site helped this family find the motel. Mia didn’t ask for an email, so leave the next step to her.'
          : 'There’s no invitation to send. Keep this note for Jo without contacting the guest.'}</p>`}
      </div>${keys}
    </div>
    ${note.followUp && html`<p class="confirmation" role="status">${icon('check')} Follow-up recorded ${where}. No message was sent.</p>`}
    <div class="sheet-actions">
      ${flag}
      ${problem && html`<button id="follow-up" class="${note.followUp ? 'text-action' : 'button primary'}"
        data-action="follow-up">${note.followUp ? 'Remove follow-up' : 'Record follow-up'}</button>`}
      ${review}
    </div>
  </section>`;
}

function reviewed(seed, note, where) {
  const saved = messageFor(seed, note);
  const reward = saved && rewardLine(seed, saved.offer);
  return html`<section class="decision recorded">
    <h2>${saved ? 'Saved reply' : 'Reviewed'}</h2>
    ${saved ? html`<p class="confirmation" role="status">${icon('check')} Reply saved ${where}. No email was sent.</p>
      <p class="saved-body">${saved.body}</p>
      ${reward && html`<p class="reward">${reward}</p>`}`
    : html`<p>${note.followUp ? 'Follow-up recorded ' + where + '.' : 'Note reviewed.'} No message was sent.</p>`}
    <div class="buttons">
      <button class="button ${saved ? 'secondary' : 'primary'}" data-action="reopen">Reopen note</button>
      ${saved && html`<a id="saved-preview" class="button primary" href="#preview/${refFor(seed, note)}">Preview as guest</a>`}
    </div>
  </section>`;
}
