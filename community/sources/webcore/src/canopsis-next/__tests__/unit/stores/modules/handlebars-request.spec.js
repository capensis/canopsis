import axios from 'axios';
import AxiosMockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';

import { useAuthStore } from '@/stores/modules/auth';
import { useHandlebarsRequestStore } from '@/stores/modules/handlebars-request';

vi.mock('@/stores/modules/auth', async () => {
  const { defineStore } = await vi.importActual('pinia');

  return {
    useAuthStore: defineStore('auth', {
      state: () => ({ isLoggedIn: true, currentUser: { _id: 'first-user' } }),
    }),
  };
});

describe('handlebars request store', () => {
  const axiosMockAdapter = new AxiosMockAdapter(axios);
  const options = { url: 'https://api.example.com/data' };
  let store;

  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    store = useHandlebarsRequestStore();
    axiosMockAdapter.reset();
  });

  afterEach(() => {
    store.$dispose();
    vi.useRealTimers();
  });

  afterAll(() => axiosMockAdapter.restore());

  it('shares a pending GET even when another consumer forces refresh', async () => {
    let resolveResponse;

    axiosMockAdapter.onGet(options.url).reply(() => new Promise((resolve) => {
      resolveResponse = resolve;
    }));

    const first = store.fetchResponse(options);
    const second = store.fetchResponse(options, { force: true });

    expect(axiosMockAdapter.history.get).toHaveLength(1);

    resolveResponse([200, { value: 'shared' }]);

    await expect(first).resolves.toEqual({ value: 'shared' });
    await expect(second).resolves.toEqual({ value: 'shared' });
  });

  it('expires cached data one second after the response, rather than request start', async () => {
    let resolveResponse;

    axiosMockAdapter.onGet(options.url).replyOnce(() => new Promise((resolve) => {
      resolveResponse = resolve;
    }));
    axiosMockAdapter.onGet(options.url).reply(200, { value: 'fresh' });

    const first = store.fetchResponse(options);

    await vi.advanceTimersByTimeAsync(2000);
    resolveResponse([200, { value: 'cached' }]);
    await first;

    await vi.advanceTimersByTimeAsync(999);

    await expect(store.fetchResponse(options)).resolves.toEqual({ value: 'cached' });
    expect(axiosMockAdapter.history.get).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(1);

    await expect(store.fetchResponse(options)).resolves.toEqual({ value: 'fresh' });
    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it('bypasses cached data on refresh and caches the new response', async () => {
    axiosMockAdapter.onGet(options.url).replyOnce(200, { value: 'old' });
    axiosMockAdapter.onGet(options.url).reply(200, { value: 'new' });

    await store.fetchResponse(options);

    await expect(store.fetchResponse(options, { force: true })).resolves.toEqual({ value: 'new' });
    await expect(store.fetchResponse(options)).resolves.toEqual({ value: 'new' });
    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it('retries a failed refresh without returning an older successful response', async () => {
    axiosMockAdapter.onGet(options.url).replyOnce(200, { value: 'old' });
    axiosMockAdapter.onGet(options.url).replyOnce(500);
    axiosMockAdapter.onGet(options.url).reply(200, { value: 'new' });

    await store.fetchResponse(options);

    await expect(store.fetchResponse(options, { force: true })).rejects.toThrow('Request failed with status code 500');
    await expect(store.fetchResponse(options)).resolves.toEqual({ value: 'new' });
    expect(axiosMockAdapter.history.get).toHaveLength(3);
  });

  it('normalizes method casing, header names and object key order', async () => {
    axiosMockAdapter.onGet(options.url).reply(200, { value: 'shared' });

    await store.fetchResponse({
      ...options,
      method: 'GET',
      headers: { 'X-First': '1', 'X-Second': '2' },
      data: { first: 1, nested: { a: 1, b: 2 } },
    });
    await store.fetchResponse({
      ...options,
      headers: { 'x-second': '2', 'x-first': '1' },
      data: { nested: { b: 2, a: 1 }, first: 1 },
    });

    expect(axiosMockAdapter.history.get).toHaveLength(1);
  });

  it.each([
    { url: 'https://api.example.com/other' },
    { headers: { Authorization: 'Bearer other-token' } },
    { auth: { username: 'other-user', password: 'password' } },
    { data: { value: 'other' } },
    { params: { page: 2 } },
  ])('keeps requests with different options separate: %j', async (overrides) => {
    axiosMockAdapter.onGet().reply(200, {});

    await store.fetchResponse(options);
    await store.fetchResponse({ ...options, ...overrides });

    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it('preserves cached request parameters when the caller changes its options', async () => {
    const params = { page: 1 };

    axiosMockAdapter.onGet(options.url).reply(config => [200, { page: config.params.page }]);

    await expect(store.fetchResponse({ ...options, params })).resolves.toEqual({ page: 1 });

    params.page = 2;

    await expect(store.fetchResponse({ ...options, params })).resolves.toEqual({ page: 2 });

    params.page = 1;

    await expect(store.fetchResponse({ ...options, params })).resolves.toEqual({ page: 1 });
    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it('neither shares nor caches POST requests', async () => {
    axiosMockAdapter.onPost(options.url).reply(200, {});

    await Promise.all([
      store.fetchResponse({ ...options, method: 'post' }),
      store.fetchResponse({ ...options, method: 'post' }),
    ]);
    await store.fetchResponse({ ...options, method: 'post' });

    expect(axiosMockAdapter.history.post).toHaveLength(3);
  });

  it('does not let a consumer cancel a shared GET', async () => {
    const source = axios.CancelToken.source();
    const controller = new AbortController();

    source.cancel('Consumer unmounted');
    controller.abort();
    axiosMockAdapter.onGet(options.url).reply(200, {});

    await expect(store.fetchResponse({
      ...options,
      cancelToken: source.token,
      signal: controller.signal,
    })).resolves.toEqual({});
    await store.fetchResponse(options);

    expect(axiosMockAdapter.history.get).toHaveLength(1);
  });

  it('does not restore an invalidated cache when an older request completes', async () => {
    let resolveResponse;

    axiosMockAdapter.onGet(options.url).replyOnce(() => new Promise((resolve) => {
      resolveResponse = resolve;
    }));
    axiosMockAdapter.onGet(options.url).reply(200, { value: 'new' });

    const first = store.fetchResponse(options);

    store.clearCache();
    await store.fetchResponse(options);
    resolveResponse([200, { value: 'old' }]);
    await first;

    await expect(store.fetchResponse(options)).resolves.toEqual({ value: 'new' });
    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it.each(['user', 'logout'])('clears cached data on authentication changes: %s', async (change) => {
    axiosMockAdapter.onGet(options.url).reply(200, {});

    await store.fetchResponse(options);

    const authStore = useAuthStore();

    if (change === 'user') {
      authStore.currentUser = { _id: 'second-user' };
    } else {
      authStore.isLoggedIn = false;
    }

    await store.fetchResponse(options);

    expect(axiosMockAdapter.history.get).toHaveLength(2);
  });

  it('cleans up expiration timers when the store is disposed', async () => {
    axiosMockAdapter.onGet(options.url).reply(200, {});

    await store.fetchResponse(options);

    expect(vi.getTimerCount()).toBe(1);

    store.$dispose();

    expect(vi.getTimerCount()).toBe(0);
  });
});
