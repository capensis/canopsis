import { flushPromises, shallowMount } from '@vue/test-utils';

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
});
