import { flushPromises, shallowMount } from '@vue/test-utils';
import axios from 'axios';
import AxiosMockAdapter from 'axios-mock-adapter';
import Faker from 'faker';
import { createPinia, disposePinia } from 'pinia';

import { RESPONSE_STATUSES, VIEW_PERIODIC_REFRESH_KEY } from '@/constants';

import Observer from '@/services/observer';

import CRequestHelper from '@/components/common/runtime-template/c-request-helper.vue';

const stubs = {
  'c-runtime-template': true,
};

describe('c-request-helper', () => {
  const axiosMockAdapter = new AxiosMockAdapter(axios);
  const periodicRefresh = new Observer();
  const helperId = Faker.datatype.uuid();
  const mockFn = vi.fn(context => Promise.resolve(`<div>${JSON.stringify(context)}</div>`));
  let consoleErrorSpy;
  let pinia;
  let wrappers;

  beforeEach(() => {
    pinia = createPinia();
    wrappers = [];
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    global.window = global.window || {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    global.window._handlebarsRequestHelper = global.window._handlebarsRequestHelper || {};
    global.window._handlebarsRequestHelper[helperId] = {
      options: {
        fn: mockFn,
        hash: {
          method: 'get',
          url: 'https://api.example.com/data',
        },
      },
    };
    axiosMockAdapter.reset();
    mockFn.mockClear();
  });

  afterEach(() => {
    wrappers.filter(wrapper => wrapper.exists()).forEach(wrapper => wrapper.unmount());
    disposePinia(pinia);

    /**
     * Ensure window._handlebarsRequestHelper exists before component cleanup tries to delete from it
     */
    if (global.window && !global.window._handlebarsRequestHelper) {
      global.window._handlebarsRequestHelper = {};
    }
    if (global.window && global.window._handlebarsRequestHelper) {
      delete global.window._handlebarsRequestHelper[helperId];
    }
    consoleErrorSpy.mockRestore();
    vi.clearAllMocks();
  });

  afterAll(() => axiosMockAdapter.restore());

  const factory = ({ propsData }) => {
    const wrapper = shallowMount(CRequestHelper, {
      props: propsData,
      global: {
        plugins: [pinia],
        stubs,
        provide: {
          [VIEW_PERIODIC_REFRESH_KEY]: periodicRefresh,
        },
      },
    });

    wrappers.push(wrapper);

    return wrapper;
  };

  test('Does not send request when helperData is not available', async () => {
    delete global.window._handlebarsRequestHelper[helperId];

    factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(0);
    expect(mockFn).not.toHaveBeenCalled();
  });

  test('Sends request successfully and updates template', async () => {
    const responseData = { data: { name: 'test', value: 123 } };

    axiosMockAdapter.onGet('https://api.example.com/data').reply(200, responseData);

    const wrapper = factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(mockFn).toHaveBeenCalledWith(responseData);
    expect(wrapper.vm.template).toContain('<div class="all-inherit">');
  });

  test('Sends request with custom method and options', async () => {
    const postData = { key: 'value' };
    const responseData = { success: true };

    global.window._handlebarsRequestHelper[helperId].options.hash = {
      method: 'post',
      url: 'https://api.example.com/create',
      headers: JSON.stringify({ 'Content-Type': 'application/json' }),
      data: JSON.stringify(postData),
      username: 'user',
      password: 'pass',
    };

    axiosMockAdapter.onPost('https://api.example.com/create').reply(200, responseData);

    factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(axiosMockAdapter.history.post).toHaveLength(1);
    expect(axiosMockAdapter.history.post[0].data).toBe(JSON.stringify(postData));
    expect(axiosMockAdapter.history.post[0].auth).toEqual({ username: 'user', password: 'pass' });
  });

  test('Fetches fresh data on each view refresh with an unchanged template', async () => {
    const orchestration = { flux: 'NOVALYS-RESEAU', status: 'on' };

    Object.assign(global.window._handlebarsRequestHelper[helperId].options.hash, {
      path: 'orchestrationList',
      variable: 'o',
    });

    axiosMockAdapter.onGet('https://api.example.com/data').reply(() => [
      200,
      { orchestrationList: [{ ...orchestration }] },
    ]);

    const wrapper = factory({ propsData: { helperId } });

    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(mockFn).toHaveBeenLastCalledWith({ o: [{ ...orchestration }] });
    expect(wrapper.vm.template).toContain('on');

    orchestration.status = 'off';

    await periodicRefresh.notify();
    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(2);
    expect(mockFn).toHaveBeenLastCalledWith({ o: [{ ...orchestration }] });
    expect(wrapper.vm.template).toContain('off');

    await periodicRefresh.notify();

    expect(axiosMockAdapter.history.get).toHaveLength(3);
  });

  test('Stops refreshing after component unmount', async () => {
    axiosMockAdapter.onGet('https://api.example.com/data').reply(200, { data: 'test' });

    const wrapper = factory({ propsData: { helperId } });

    await flushPromises();

    expect(periodicRefresh.childrenHandlers).toHaveLength(1);

    wrapper.unmount();

    await periodicRefresh.notify();

    expect(periodicRefresh.childrenHandlers).toHaveLength(0);
    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(global.window._handlebarsRequestHelper[helperId]).toBeUndefined();
  });

  test('Handles unauthorized error', async () => {
    axiosMockAdapter.onGet('https://api.example.com/data').reply(RESPONSE_STATUSES.unauthorized);

    const wrapper = factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(wrapper.vm.template).toContain('Unauthorized');
  });

  test('Handles timeout error', async () => {
    axiosMockAdapter.onGet('https://api.example.com/data').reply(RESPONSE_STATUSES.timeout);

    const wrapper = factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(wrapper.vm.template).toContain('Request timeout');
  });

  test('Handles other errors', async () => {
    axiosMockAdapter.onGet('https://api.example.com/data').reply(500);

    const wrapper = factory({
      propsData: { helperId },
    });

    await flushPromises();

    expect(wrapper.vm.template).toContain('Error while fetching data');
  });

  test('Ignores a GET response after component unmount', async () => {
    let resolveResponse;

    axiosMockAdapter.onGet('https://api.example.com/data').reply(() => new Promise((resolve) => {
      resolveResponse = resolve;
    }));

    const wrapper = factory({
      propsData: { helperId },
    });

    wrapper.unmount();
    resolveResponse([200, { data: 'test' }]);

    await flushPromises();

    expect(global.window._handlebarsRequestHelper[helperId]).toBeUndefined();
    expect(mockFn).not.toHaveBeenCalled();
    expect(wrapper.vm.template).toBe('');
  });

  test('Reuses a completed GET when a new helper mounts within one second', async () => {
    const secondId = `${helperId}-second`;

    global.window._handlebarsRequestHelper[secondId] = global.window._handlebarsRequestHelper[helperId];
    axiosMockAdapter.onGet('https://api.example.com/data').reply(200, { data: 'cached' });

    const first = factory({ propsData: { helperId } });

    await flushPromises();
    first.unmount();

    const second = factory({ propsData: { helperId: secondId } });

    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(mockFn).toHaveBeenCalledTimes(2);
    expect(second.vm.template).toContain('cached');
  });

  test('Reuses an ongoing GET across an unmount and remount', async () => {
    const secondId = `${helperId}-second`;
    let resolveResponse;

    global.window._handlebarsRequestHelper[secondId] = global.window._handlebarsRequestHelper[helperId];
    axiosMockAdapter.onGet('https://api.example.com/data').reply(() => new Promise((resolve) => {
      resolveResponse = resolve;
    }));

    const first = factory({ propsData: { helperId } });

    first.unmount();

    const second = factory({ propsData: { helperId: secondId } });

    expect(axiosMockAdapter.history.get).toHaveLength(1);

    resolveResponse([200, { data: 'shared' }]);
    await flushPromises();

    expect(mockFn).toHaveBeenCalledTimes(1);
    expect(second.vm.template).toContain('shared');
  });

  test('Shares a GET across helpers while rendering their own response contexts', async () => {
    const secondId = `${helperId}-second`;
    const secondFn = vi.fn(() => Promise.resolve('<div>second template</div>'));
    const { options } = global.window._handlebarsRequestHelper[helperId];

    global.window._handlebarsRequestHelper[secondId] = {
      options: {
        fn: secondFn,
        hash: { ...options.hash, path: 'data', variable: 'result' },
      },
    };
    axiosMockAdapter.onGet('https://api.example.com/data').reply(200, { data: { value: 'shared' } });

    factory({ propsData: { helperId } });

    const second = factory({ propsData: { helperId: secondId } });

    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(mockFn).toHaveBeenCalledWith({ data: { value: 'shared' } });
    expect(secondFn).toHaveBeenCalledWith({ result: { value: 'shared' } });
    expect(second.vm.template).toContain('second template');

    await periodicRefresh.notify();
    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(2);
    expect(mockFn).toHaveBeenCalledTimes(2);
    expect(secondFn).toHaveBeenCalledTimes(2);
  });

  test('Ignores a block that finishes rendering after component unmount', async () => {
    let resolveHtml;

    mockFn.mockImplementationOnce(() => new Promise((resolve) => {
      resolveHtml = resolve;
    }));
    axiosMockAdapter.onGet('https://api.example.com/data').reply(200, {});

    const wrapper = factory({ propsData: { helperId } });

    await flushPromises();
    wrapper.unmount();
    resolveHtml('<div>stale template</div>');
    await flushPromises();

    expect(axiosMockAdapter.history.get).toHaveLength(1);
    expect(wrapper.vm.template).toBe('');
  });

  test('Still cancels an individual POST on unmount', async () => {
    global.window._handlebarsRequestHelper[helperId].options.hash.method = 'post';
    axiosMockAdapter.onPost('https://api.example.com/data').reply(200, {});

    const wrapper = factory({ propsData: { helperId } });
    const [{ cancelToken }] = axiosMockAdapter.history.post;

    wrapper.unmount();
    await flushPromises();

    expect(cancelToken.reason.message).toBe('Component unmounted');
    expect(mockFn).not.toHaveBeenCalled();
  });
});
