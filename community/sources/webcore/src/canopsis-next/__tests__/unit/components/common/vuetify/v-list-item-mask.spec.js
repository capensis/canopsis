import { shallowMount } from '@vue/test-utils';

import VListItemMask from '@/components/common/vuetify/v-list-item-mask.vue';

describe('v-list-item-mask', () => {
  let wrapper;

  afterEach(() => wrapper?.unmount());

  it.each([
    ['Un État actif', 'etat', 'État'],
    ['Un Etat actif', 'ÉTAT', 'Etat'],
    ['Un État actif', 'e\u0301tat', 'État'],
    ['Un E\u0301tat actif', 'état', 'E\u0301tat'],
    ['Un E\u0301tat actif', 'e', 'E\u0301'],
    ['Un cœur actif', 'coeur', 'cœur'],
    ['Un cœur actif', 'actif', 'actif'],
    ['Un E\u0301tat actif', 'actif', 'actif'],
    ['Un État actif', 'absent', ''],
    ['Un État actif', '', ''],
  ])('highlights the original substring in %s for %s', (text, mask, highlighted) => {
    wrapper = shallowMount(VListItemMask, { props: { text, mask, ignoreAccents: true } });

    expect(wrapper.find('.v-list-item__mask').text()).toBe(highlighted);
    expect(wrapper.text()).toBe(text);
  });

  it.each([
    ['etat', ''],
    ['ÉTAT', 'État'],
  ])('preserves default accent-sensitive highlighting for %s', (mask, highlighted) => {
    wrapper = shallowMount(VListItemMask, { props: { text: 'Un État actif', mask } });

    expect(wrapper.find('.v-list-item__mask').text()).toBe(highlighted);
    expect(wrapper.text()).toBe('Un État actif');
  });
});
