'use strict';

/**
 * Single source of truth for remote endpoints.
 * The HTTP adapter must not be used until the Laravel API exists.
 * The updater feed is a public directory; the agent never contacts it.
 */
module.exports = {
  apiBaseUrl: 'https://app.agencypush.com',
  updateFeedUrl: 'https://app.agencypush.com/download',
};
