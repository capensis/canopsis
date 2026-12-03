import axios, { AxiosHeaders } from 'axios';
import stringify from 'fast-json-stable-stringify';
import { defineStore } from 'pinia';
import { onScopeDispose, watch } from 'vue';

import { useAuthStore } from './auth';

const REQUEST_CACHE_TTL = 1000;

/**
 * Build a stable key regardless of object key order and header name casing.
 *
 * @param {Object} options
 * @returns {string}
 */
const getRequestKey = (options) => {
  const headers = new AxiosHeaders(options.headers).toJSON();
  const headerEntries = Object.entries(headers);
  const normalizedHeaderEntries = headerEntries.map(([name, value]) => [name.toLowerCase(), value]);
  const normalizedHeaders = Object.fromEntries(normalizedHeaderEntries);
  const normalizedOptions = { ...options, headers: normalizedHeaders };

  return stringify(normalizedOptions);
};

export const useHandlebarsRequestStore = defineStore('handlebarsRequest', () => {
  const authStore = useAuthStore();
  // Keep promises and response data outside reactive/serialized Pinia state.
  const requests = new Map();

  const clearCache = () => {
    requests.forEach(entry => clearTimeout(entry.timer));
    requests.clear();
  };

  /**
   * Share pending GETs and reuse successful response data for one second.
   * Refresh bypasses settled results, while still sharing a pending request.
   * Other methods retain their individual requests and cancellation tokens.
   *
   * @param {Object} options - Axios request options.
   * @param {Object} [config]
   * @param {boolean} [config.force = false]
   * @returns {Promise<*>}
   */
  const fetchResponse = async (options, { force = false } = {}) => {
    const method = (options.method || 'get').toLowerCase();

    if (method !== 'get') {
      const { data } = await axios(options);

      return data;
    }

    const { cancelToken, signal, ...requestOptions } = options;
    const config = { ...requestOptions, method };
    const key = getRequestKey(config);
    const cached = requests.get(key);

    if (cached?.promise) {
      return cached.promise;
    }

    if (!force && cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    clearTimeout(cached?.timer);

    const entry = {};

    requests.set(key, entry);

    entry.promise = axios(config).then(({ data }) => {
      if (requests.get(key) === entry) {
        entry.data = data;
        entry.expiresAt = Date.now() + REQUEST_CACHE_TTL;
        entry.promise = null;
        entry.timer = setTimeout(() => requests.delete(key), REQUEST_CACHE_TTL);
      }

      return data;
    }).catch((err) => {
      if (requests.get(key) === entry) {
        requests.delete(key);
      }

      throw err;
    });

    return entry.promise;
  };

  watch(
    [() => authStore.isLoggedIn, () => authStore.currentUser?._id],
    clearCache,
    { flush: 'sync' },
  );
  onScopeDispose(clearCache);

  return {
    fetchResponse,
    clearCache,
  };
});
