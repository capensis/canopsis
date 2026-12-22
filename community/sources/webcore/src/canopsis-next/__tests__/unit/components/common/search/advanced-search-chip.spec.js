import { flushPromises, shallowMount } from '@vue/test-utils';

import { KEY_CODES } from '@/constants';

import AdvancedSearchChip from '@/components/common/search/partials/advanced-search-chip.vue';
import VariablesList from '@/components/common/text-editor/variables-list.vue';

describe('advanced-search-chip', () => {
  let wrapper;

  const factory = (props) => {
    wrapper = shallowMount(AdvancedSearchChip, {
      props,
      global: {
        stubs: {
          'c-tooltip': true,
          'c-icon': true,
          'v-menu': { template: '<div><slot name="activator" :props="{}" /><slot /></div>' },
          'v-chip': { template: '<span class="test-chip"><slot /></span>' },
        },
      },
    });

    return wrapper.findComponent(VariablesList);
  };

  afterEach(() => wrapper?.unmount());

  it.each([true, false])('displays the label for boolean value %s', async (value) => {
    factory({
      modelValue: value,
      items: [{ text: 'True', value: true }, { text: 'False', value: false }],
    });

    await flushPromises();

    expect(wrapper.find('.test-chip').text()).toBe(value ? 'True' : 'False');

    await wrapper.setProps({ modelValue: !value });
    await flushPromises();

    expect(wrapper.find('.test-chip').text()).toBe(value ? 'False' : 'True');
  });

  it.each([true, false])('preserves boolean value %s when selected', async (value) => {
    const list = factory({
      items: [{ text: 'True', value: true }, { text: 'False', value: false }],
    });

    await flushPromises();

    list.vm.$emit('update:value', value);
    await flushPromises();

    expect(wrapper.emitted('update:modelValue')).toEqual([[value]]);

    await wrapper.setProps({ modelValue: value });
    await flushPromises();

    expect(wrapper.find('.test-chip').text()).toBe(value ? 'True' : 'False');
  });

  it('updates the dropdown when aliases arrive after dictionary keys', async () => {
    const infos = {
      text: 'Infos',
      value: 'infos',
      items: [{ text: 'environment', value: 'environment' }],
    };
    const list = factory({ items: [infos] });

    await flushPromises();

    expect(list.props('items')).toEqual([infos]);

    const alias = { text: 'ENV', value: 'ENV', alias: true };

    await wrapper.setProps({ items: [infos, alias] });
    await flushPromises();

    expect(list.props('items')).toEqual([infos, alias]);

    list.vm.$emit('update:value', alias);
    await flushPromises();

    expect(wrapper.emitted('update:modelValue')).toEqual([['ENV']]);
  });

  it('replaces aliases in the dropdown when the number of items stays the same', async () => {
    const list = factory({ items: [{ text: 'ENV', value: 'ENV', alias: true }] });

    await flushPromises();

    const alias = { text: 'Environment', value: 'Environment', alias: true };

    await wrapper.setProps({ items: [alias] });
    await flushPromises();

    expect(list.props('items')).toEqual([alias]);
  });

  it('keeps cached suggestions when items are recreated with the same content', async () => {
    const getItems = () => [
      {
        text: 'Infos',
        value: 'infos',
        items: [{ text: 'environment', value: 'environment' }],
      },
      { text: 'ENV', value: 'ENV', alias: true },
    ];
    const list = factory({ items: getItems() });

    await flushPromises();

    const cachedItems = list.props('items');

    await wrapper.setProps({ items: getItems() });
    await flushPromises();

    expect(list.props('items')).toBe(cachedItems);
  });

  describe('search matching', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it.each(['etat', 'ÉTAT', 'e\u0301tat'])('ignores accents when filtering local suggestions for %s', async (search) => {
      const items = [
        { label: 'État', value: 'state' },
        { label: 'Etat secondaire', value: 'secondary_state' },
        { label: 'Statut', value: 'status' },
      ];
      const list = factory({ items, itemText: 'label', alwaysActive: true });

      await flushPromises();
      await wrapper.find('input').setValue(search);
      await vi.advanceTimersByTimeAsync(100);
      await flushPromises();

      expect(list.props('items')).toEqual(items.slice(0, 2));
      expect(list.props('ignoreAccents')).toBe(true);
    });

    it.each(['etat', 'ÉTAT', 'e\u0301tat'])('ignores accents when selecting a local suggestion with Enter for %s', async (search) => {
      factory({ items: [{ text: 'État', value: 'state' }], alwaysActive: true });

      await flushPromises();
      await wrapper.find('input').setValue(search);
      await wrapper.find('input').trigger('keydown', { keyCode: KEY_CODES.enter });

      expect(wrapper.emitted('update:modelValue')).toEqual([['state']]);
    });

    it('preserves accents in free text values', async () => {
      factory({ allowText: true, alwaysActive: true });

      await flushPromises();
      await wrapper.find('input').setValue('État');
      await wrapper.find('input').trigger('keydown', { keyCode: KEY_CODES.enter });

      expect(wrapper.emitted('update:modelValue')).toEqual([['État']]);
    });

    it('uses accent-insensitive highlighting for server suggestions and preserves the query', async () => {
      const items = [{ text: 'Etat', value: 'state' }, { text: 'Statut', value: 'status' }];
      const fetchItems = vi.fn().mockResolvedValue({
        data: items,
        meta: { total_count: items.length, page_count: 1 },
      });
      const list = factory({ fetchItems, alwaysActive: true });

      await flushPromises();
      fetchItems.mockClear();

      await wrapper.find('input').setValue('ÉTAT');
      await vi.advanceTimersByTimeAsync(100);
      await flushPromises();

      expect(fetchItems).toHaveBeenCalledWith({ params: expect.objectContaining({ search: 'ÉTAT' }) });
      expect(list.props('items')).toEqual(items);
      expect(list.props('search')).toBe('ÉTAT');
      expect(list.props('ignoreAccents')).toBe(true);
    });

    it('keeps accent-sensitive Enter selection for lazy search fields', async () => {
      const items = [{ text: 'État', value: 'state' }];
      const fetchItems = vi.fn().mockResolvedValue({
        data: items,
        meta: { total_count: items.length, page_count: 1 },
      });
      factory({ items, fetchItems, alwaysActive: true });

      await flushPromises();
      await wrapper.find('input').setValue('etat');
      await wrapper.find('input').trigger('keydown', { keyCode: KEY_CODES.enter });

      expect(wrapper.emitted('update:modelValue')).toBeUndefined();

      await wrapper.find('input').setValue('ÉTAT');
      await wrapper.find('input').trigger('keydown', { keyCode: KEY_CODES.enter });

      expect(wrapper.emitted('update:modelValue')).toEqual([['state']]);
    });
  });
});
