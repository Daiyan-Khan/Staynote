import { html, announce, showError } from './ui.mjs';
import { guestView, bindGuest, confirmation } from './guest.mjs';
import { desk, noteList } from './desk.mjs';
import { addNote, refFor, routeFor, changeStatus, editDraft, saveReply } from './model.mjs';
import { editor, invitation, enquiry } from './reply.mjs';
import { comparison, dollars } from './rules.mjs';
import { demoStore, touchesDemo, withDemoLock } from './storage.mjs';
import { createStays, resetStays, touchesStays } from './stays-controller.mjs';

const app = document.getElementById('app');
const dialog = document.getElementById('reset');
dialog.remove();
const banner = document.getElementById('storage');
const small = matchMedia('(max-width: 799px)');
let seed, store, current, stays;

function savedWhere() {
  return store.mode === 'temporary' ? 'in this tab only' : 'on this device';
}

function storageNotice() {
  banner.textContent = store.mode === 'temporary'
    ? 'Temporary demo. Changes stay in this tab only and will be lost on reload.' : '';
}

function navigate(hash, replace = false, focus = '') {
  const ref = current?.note && refFor(seed, current.note);
  const state = { epoch: store.state.epoch, ref, from: current?.view };
  history[replace ? 'replaceState' : 'pushState'](state, '', hash || location.pathname);
  render(focus);
}

function submitGuest(input, id) {
  dispatch(() => {
    const note = addNote(store.state, input, id);
    if (!persist(note)) return;
    navigate('#thanks/' + refFor(seed, note), true);
  });
}

function render(focus = '', initial = false) {
  announce('');
  storageNotice();
  if (store.mode === 'invalid') {
    current = null;
    document.body.dataset.surface = 'error';
    document.title = 'Recover demo · Staynote';
    app.innerHTML = html`<main class="recovery"><h1 tabindex="-1">We couldn’t read this demo.</h1>
      <p>The stored notes are incomplete or damaged. You can try a temporary session without replacing them, or reset to the four examples.</p>
      <div class="buttons">
        <button class="button primary" data-action="temporary">Use temporary demo</button>
        <button class="button secondary" data-action="reset">Reset sample data</button>
      </div></main>`;
    return;
  }
  const state = store.state;
  if (history.state?.epoch && history.state.epoch !== state.epoch) {
    history.replaceState(null, '', '#open');
  }
  const last = current?.view;
  current = routeFor(seed, state, location.hash, history.state);
  const { view, note, status } = current;
  const ref = note && refFor(seed, note);
  const hash = view === 'list' ? (status === 'open' && !location.hash ? '' : '#' + status)
    : view === 'guest' ? '#guest' : view === 'stays' ? location.hash : '#' + view + '/' + ref;
  const from = history.state?.from;
  history.replaceState({ epoch: state.epoch, ref, from }, '', hash || location.pathname);
  document.body.dataset.surface = ['guest','thanks','preview','enquiry'].includes(view) ? 'guest' : 'desk';
  const headings = { guest: 'Leave a note', thanks: 'Thank you', list: 'Guest notes', note: 'Guest note',
    reply: 'Review reply', preview: 'A note from Jo', enquiry: 'Check dates with Jo', stays: 'Direct stays' };
  document.title = headings[view] + ' · Staynote';
  if (view === 'guest') {
    app.innerHTML = guestView(seed, ref ? '#note/' + ref : '#open');
    bindGuest(seed, submitGuest);
  } else if (view === 'thanks') {
    app.innerHTML = confirmation(seed, note, ref);
  } else if (view === 'preview') {
    app.innerHTML = invitation(seed, note);
    if (last === 'enquiry') focus = 'contact-link';
  } else if (view === 'enquiry') {
    app.innerHTML = enquiry(seed, note, from === 'reply' && status === 'open');
  } else if (view === 'stays') {
    app.innerHTML = stays.view(current);
  } else {
    app.innerHTML = desk(seed, state.notes, current, view === 'reply' && editor(seed, note), savedWhere());
    if (view === 'reply' && last === 'preview') focus = 'preview';
    if (view === 'reply' && last === 'enquiry') focus = 'direct-preview';
    if (view === 'note' && last === 'preview') focus = 'saved-preview';
    if (view === 'note' && last === 'reply' && status === 'open') focus = 'review-reply';
  }
  if (initial) return;
  if (!focus) window.scrollTo(0, 0);
  const target = document.getElementById(focus) ||
    (view === 'list' && small.matches ? document.getElementById('list-title') : app.querySelector('h1'));
  target?.focus({ preventScroll: !focus });
}

function reset(temporary = false) {
  store.reset(temporary);
  if (store.mode === 'local') resetStays();
  current = null;
  navigate('', true);
  if (!temporary && store.mode === 'temporary') {
    banner.textContent += ' Reset applied only in this tab. Stored data was not changed.';
  } else {
    announce(temporary ? 'Temporary demo started.' : 'Four sample notes restored.');
  }
}

function sync() {
  const epoch = store.state?.epoch;
  if (!store.sync()) return false;
  if (!store.state || epoch !== store.state.epoch) {
    if (dialog.open) dialog.close('cancel');
    const guest = document.body.dataset.surface === 'guest';
    current = null;
    history.replaceState(null, '', guest ? '#guest' : location.pathname);
    render();
    announce('Demo data changed in another tab.');
    return true;
  }
  storageNotice();
  if (current?.view === 'guest' || current?.view === 'thanks') return false;
  // New arrivals update the rail without replacing the editor, selection or undo stack.
  if (current?.note) {
    const fresh = store.state.notes.find(n => n.id === current.note.id);
    if (fresh && JSON.stringify(fresh) === JSON.stringify(current.note)) {
      current.note = fresh;
      const inbox = document.querySelector('.inbox');
      if (inbox) inbox.outerHTML = noteList(seed, store.state.notes, fresh, fresh.status);
      return false;
    }
    // If a peer reviewed the selected guest, stay with that guest on desktop.
    if (fresh && current.view === 'list' && !small.matches && current.status !== fresh.status) {
      history.replaceState(history.state, '', '#note/' + refFor(seed, fresh));
    }
    render('', true);
    if (document.body.dataset.surface === 'desk') {
      banner.textContent = 'This note changed in another tab. Check the latest version before continuing.';
    }
    return true;
  }
  render('', true);
  return true;
}

// A queued click belongs to the exact screen on which it was made. A reset
// or another edit to that note invalidates it. An unrelated arrival does not.
function dispatch(action) {
  const displayed = current;
  return withDemoLock(() => {
    if (displayed !== current || sync() || !store.state) return;
    action();
  });
}

function persist(note) {
  if (store.write(note)) return true;
  sync();
  return false;
}

function showReset() {
  const menu = document.getElementById('demo');
  if (menu) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
  dialog.returnValue = 'cancel';
  document.body.append(dialog);
  dialog.showModal();
}

function changeNote(action) {
  if (!current.note) return;
  const note = current.note;
  if (!changeStatus(note, action)) return;
  if (!persist(note)) return;
  if (action === 'review') {
    navigate('#open', true);
    announce('Note moved to Reviewed.');
  } else if (action === 'reopen') {
    navigate('#note/' + refFor(seed, note), true);
    announce('Note reopened.');
  } else {
    render(action);
    announce(action === 'flag'
      ? (note.flagged ? 'Problem flagged. Invitations paused.' : 'Problem flag removed.')
      : (note.followUp ? 'Local follow-up recorded.' : 'Follow-up removed.'));
  }
}

function useReply(action) {
  const field = document.getElementById('message');
  if (!field || current.view !== 'reply') return;
  if (!field.value.trim()) {
    showError(field.form, 'message', 'Write a message before you preview or save your reply.');
    field.focus();
    return;
  }
  const { note } = current;
  if (!editDraft(seed, note, { body: field.value })) return;
  if (action === 'save' && !saveReply(seed, note)) return;
  if (!persist(note)) return;
  if (action === 'save') {
    navigate('#note/' + refFor(seed, note), true);
    announce('Reply saved ' + savedWhere() + '. No email was sent.');
  } else {
    navigate('#' + action + '/' + refFor(seed, note));
  }
}

app.addEventListener('input', event => {
  const field = event.target;
  if (field.id !== 'message' || current.view !== 'reply') return;
  showError(field.form, 'message');
  const body = field.value;
  dispatch(() => {
    if (editDraft(seed, current.note, { body })) {
      if (!persist(current.note)) return;
      storageNotice();
    }
  });
});

app.addEventListener('submit', event => {
  if (current?.view === 'stays') {
    event.preventDefault();
    const form = event.target;
    return dispatch(() => stays.submit(current, form));
  }
  if (event.target.id !== 'reply-form') return;
  event.preventDefault();
  dispatch(() => useReply('save'));
});

app.addEventListener('change', event => {
  const field = event.target;
  if (current?.view === 'stays' && field.id === 'stay-offer-choice') {
    return dispatch(() => stays.chooseOffer(current, field));
  }
  if (field.name !== 'offer' || !field.checked) return;
  dispatch(() => {
    if (!editDraft(seed, current.note, { offer: field.value })) return;
    if (!persist(current.note)) return;
    render('', true);
    document.getElementById(field.id)?.focus({ preventScroll: true });
    const result = comparison(seed, current.note.channel, field.value);
    announce('Direct ' + dollars(result.direct) + '. Difference ' + dollars(result.difference, true) + '.');
  });
});

dialog.addEventListener('close', () => {
  dialog.remove();
  if (dialog.returnValue === 'reset') withDemoLock(() => reset());
});

document.addEventListener('focusin', event => {
  const menu = document.getElementById('demo');
  if (menu?.open && !menu.contains(event.target)) menu.open = false;
});

document.addEventListener('keydown', event => {
  const menu = document.getElementById('demo');
  if (event.key === 'Escape' && menu?.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});

document.addEventListener('click', event => {
  const menu = document.getElementById('demo');
  if (menu && !menu.contains(event.target)) menu.open = false;
  const stayControl = event.target.closest('[data-stay-action]');
  if (stayControl && current?.view === 'stays') {
    event.preventDefault();
    return dispatch(() => stays.click(current, stayControl));
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'reset') return showReset();
  if (action === 'temporary') return reset(true);
  if (action === 'preview' || action === 'enquiry') return dispatch(() => useReply(action));
  if (action) return dispatch(() => changeNote(action));
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
  event.preventDefault();
  dispatch(() => {
    const back = current.view === 'note' && link.classList.contains('mobile-back');
    navigate(link.hash, false, back ? 'row-' + refFor(seed, current.note) : '');
  });
});

try {
  const response = await fetch('./demo/guests.json');
  if (!response.ok) throw Error('Samples unavailable');
  seed = await response.json();
  store = await withDemoLock(() => demoStore(seed));
  stays = createStays(seed, () => store.state, render, () => store.mode === 'temporary');
  render('', true);
  window.addEventListener('popstate', () => {
    withDemoLock(() => { if (!sync()) render(); });
  });
  window.addEventListener('storage', event => {
    if (touchesDemo(event.key)) withDemoLock(sync);
    if (touchesStays(event.key) && current?.view === 'stays' && current.stayTab === 'bookings') {
      withDemoLock(() => { if (!sync()) render('', true); });
    }
  });
} catch (error) {
  console.error('Staynote could not start.', error);
  app.innerHTML = html`<main class="recovery"><h1>Staynote couldn’t open.</h1>
    <p>Check the local server and sample files, then try again.</p>
    <a class="button primary" href="./">Try again</a></main>`;
}
