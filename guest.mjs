import { html, icon, postcard, showError, announce } from './ui.mjs';
import { countText, declinesEmail, validateGuest } from './rules.mjs';

export function guestView(seed, back) {
  return postcard(seed.property, html`
    <h1 tabindex="-1">Leave ${seed.property.owner} a note</h1>
    <form id="guest-form" autocomplete="off" novalidate>
      <label class="question" for="note-text">What would you like us to remember for next time?</label>
      <textarea id="note-text" name="text" rows="4" aria-describedby="text-error count demo-hint"
        placeholder="Use sample details only" required></textarea>
      <p class="error" id="text-error" role="alert"></p>
      <div class="helper-row">
        <button class="text-action underlined" type="button" id="example">Try an example</button>
        <span id="sample-hint" hidden>Demo · Sample details only</span>
        <span id="count" class="muted">0 / 500</span>
      </div>
      <label class="opt-in">
        <input type="checkbox" name="invite" aria-controls="contact" aria-describedby="consent-info">
        <span>I’d like an email about my next stay</span>
      </label>
      <p class="muted small" id="consent-info" role="status">You can leave feedback without an email.</p>
      <fieldset id="contact" hidden disabled>
        <legend class="sr-only">Sample details only</legend>
        <label for="name">Demo name</label>
        <input id="name" name="name" type="text" maxlength="80" required aria-describedby="name-error">
        <p class="error" id="name-error" role="alert"></p>
        <label for="email">Demo email</label>
        <input id="email" name="email" type="email" inputmode="email" required
          spellcheck="false" autocapitalize="none" aria-describedby="email-error email-hint">
        <p class="error" id="email-error" role="alert"></p>
        <p id="email-hint" class="muted small">Use an @example.test address. No email will be sent.</p>
      </fieldset>
      <button class="button primary" type="submit">Leave my note</button>
    </form>
    <footer class="guest-footer">
      <div><span class="wordmark">Staynote</span>
        <a class="text-action" href="${back}">${icon('back')} Jo’s desk</a></div>
      <p class="muted small" id="demo-hint">This demo stays in this browser. Anyone using it can read your note.</p>
    </footer>`);
}

export function bindGuest(seed, submit) {
  const form = document.getElementById('guest-form');
  const contact = document.getElementById('contact');
  const { text, invite, email } = form.elements;
  const name = form.elements.namedItem('name');
  const count = document.getElementById('count');
  const example = document.getElementById('example');
  const hint = document.getElementById('sample-hint');
  const permission = document.getElementById('consent-info');
  const originalHint = permission.textContent;
  const sample = seed.exampleSubmission;
  const id = crypto.randomUUID();
  let submitted = false;

  function updateContact() {
    const declined = invite.checked && declinesEmail(text.value);
    const message = declined
      ? 'Your note asks for no email. We’ll keep feedback only and discard your contact details.'
      : originalHint;
    if (permission.textContent !== message) permission.textContent = message;
    const show = invite.checked && !declined;
    if (show === !contact.hidden) return;
    contact.hidden = contact.disabled = !show;
    name.value = show ? sample.name : '';
    email.value = show ? sample.email : '';
    showError(form, 'name');
    showError(form, 'email');
  }
  function updateNote() {
    const length = countText(text.value);
    example.hidden = length > 0;
    hint.hidden = !length;
    count.textContent = length + ' / 500';
    showError(form, 'text', length > 500 ? 'Shorten your note to 500 characters or fewer.' : '');
    updateContact();
  }
  form.addEventListener('input', event => {
    if (event.target === text) updateNote();
    if (event.target === email || event.target === name) showError(form, event.target.name);
  });
  example.addEventListener('click', () => {
    if (text.value.trim()) return;
    text.value = sample.text;
    updateNote();
    text.focus();
    announce('Example note added. You can edit it.');
  });
  invite.addEventListener('change', () => {
    updateContact();
    if (invite.checked) form.querySelector('[type=submit]').scrollIntoView({ block: 'nearest' });
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (submitted) return;
    const input = { text: text.value, invite: invite.checked, name: name.value, email: email.value };
    const errors = validateGuest(input);
    for (const key of ['text', 'name', 'email']) showError(form, key, errors[key]);
    const first = Object.keys(errors)[0];
    if (first) {
      form.elements.namedItem(first).focus();
      return;
    }
    submitted = true;
    form.querySelector('[type=submit]').disabled = true;
    submit(input, id);
  });
}

export function confirmation(seed, note, ref) {
  return postcard(seed.property, html`<div class="thanks">
    <h1 tabindex="-1">Thanks. Jo can read your note.</h1>
    <p>${note.invite ? 'You’ve asked for an email about your next stay.' : 'You haven’t signed up for emails.'}</p>
    <p class="small muted">Demo only. Your note stays in this browser. No email was sent.</p>
    <a class="button primary" href="#note/${ref}">View at Jo’s desk ${icon('arrow')}</a>
  </div>`);
}
