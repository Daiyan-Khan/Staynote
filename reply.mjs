import { html, icon, keys, postcard } from './ui.mjs';
import { permission } from './desk.mjs';
import { refFor, messageFor } from './model.mjs';
import { canCompare, comparison, dollars, offerById, rewardLine } from './rules.mjs';

function summary(seed, note, message) {
  if (!canCompare(note)) {
    return note.channel === 'direct'
      ? 'Already direct · No perk · $0 in avoided fees'
      : 'Booking route unknown · No perk';
  }
  const { difference } = comparison(seed, 'site', message.offer);
  const benefit = dollars(Math.abs(difference)) + (difference < 0 ? ' less' : ' more');
  return html`<span class="${difference < 0 && 'loss'}">${offerById(seed, message.offer).label} · One night · ${benefit} if they switch</span>
    <span class="muted">Before other costs</span>`;
}

export function editor(seed, note) {
  const message = messageFor(seed, note);
  const reward = rewardLine(seed, message.offer);
  const ref = refFor(seed, note);
  return html`<div class="editor">
    <div class="editor-top">
      <div>
        <a class="text-action" id="back-note" href="#note/${ref}">${icon('back')} Back to note</a>
        <h1 tabindex="-1">Review reply</h1>
      </div>
      ${keys}
    </div>
    <div class="recipient"><span>To</span><strong>${note.name}</strong>${permission(note)}</div>
    <form id="reply-form" novalidate>
      <label for="message">Your message</label>
      <textarea id="message" name="message" required rows="4" aria-describedby="message-error">${message.body}</textarea>
      <p class="error" id="message-error" role="alert"></p>
      ${reward && html`<p class="reward">${reward}</p>`}
      <button type="button" id="direct-preview" class="direct-link" data-action="enquiry">
        ${icon('link')}<span><strong>Check dates with Jo</strong><span>Direct booking preview</span></span>
      </button>
      <div class="offer-summary">${summary(seed, note, message)}</div>
      <div class="buttons">
        <button class="button primary" type="submit">Save reply</button>
        <button class="button secondary" type="button" id="preview" data-action="preview">Preview as guest</button>
      </div>
      <p class="small muted">Demo only. No email will be sent.</p>
    </form>
  </div>`;
}

export function invitation(seed, note) {
  const ref = refFor(seed, note);
  const message = messageFor(seed, note);
  const reward = rewardLine(seed, message.offer);
  const reviewed = note.status === 'reviewed';
  return html`<div class="preview-wrap">
    <a class="text-action" id="return-reply" href="#${reviewed ? 'note' : 'reply'}/${ref}">${icon('back')}
      ${reviewed ? 'Back to note' : 'Back to reply'}</a>
    ${postcard(seed.property, html`<div class="invitation">
      <h1 class="sr-only" tabindex="-1">A note from Jo</h1>
      <p class="saved-body">${message.body}</p>
      ${reward && html`<p class="reward">${reward}</p>`}
      <a class="button primary" id="contact-link" href="#enquiry/${ref}">Check dates with Jo ${icon('arrow')}</a>
    </div>`)}
  </div>`;
}

export function enquiry(seed, note, fromEditor) {
  const ref = refFor(seed, note);
  return html`<div class="preview-wrap enquiry">
    ${postcard(seed.property, html`<h1 tabindex="-1">Check dates with Jo</h1>
      <p>In a live motel this would go to reception. No request was sent.</p>
      <a class="button primary" href="#${fromEditor ? 'reply' : 'preview'}/${ref}">
        ${icon('back')} ${fromEditor ? 'Back to reply' : 'Back to invitation'}
      </a>
      <a class="button secondary" href="#stays/invitation/${ref}">Try a mock return booking</a>`)}
  </div>`;
}
