'use strict';

/**
 * Status line under the timer button.
 * Only the exact message "Saved." auto-clears. Any new set() cancels a
 * pending clear so a second save is not wiped by the first save's timer.
 *
 * @param {{ delayMs?: number, setTimeout?: Function, clearTimeout?: Function, onChange?: Function }} [options]
 */
function createStatusLine(options) {
  const opts = options || {};
  const delayMs = opts.delayMs || 3000;
  const setTimeoutFn = opts.setTimeout || setTimeout;
  const clearTimeoutFn = opts.clearTimeout || clearTimeout;
  const onChange = typeof opts.onChange === 'function' ? opts.onChange : function () {};
  let timer = null;
  let text = '';
  let isError = false;

  function pending() {
    return timer !== null;
  }

  function emit() {
    onChange({ text, isError });
  }

  function cancel() {
    if (timer !== null) {
      clearTimeoutFn(timer);
      timer = null;
    }
  }

  function set(message, error) {
    cancel();
    text = message ? String(message) : '';
    isError = Boolean(error) && Boolean(text);
    if (text && !isError && text === 'Saved.') {
      timer = setTimeoutFn(function () {
        timer = null;
        set('', false);
      }, delayMs);
    }
    emit();
    return { text, isError };
  }

  return {
    set,
    get() {
      return { text, isError };
    },
    pending,
    cancel,
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createStatusLine };
}

if (typeof window !== 'undefined') {
  window.AgencyPushStatusLine = { createStatusLine };
}
