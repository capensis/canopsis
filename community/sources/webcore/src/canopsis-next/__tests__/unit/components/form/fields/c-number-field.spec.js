import { createNumberInputStub } from '@unit/stubs/input';
import { generateShallowRenderer } from '@unit/utils/vue';
import { mount } from '@vue/test-utils';
import Faker from 'faker';
import { createPinia } from 'pinia';

import VeeValidate from '@/plugins/vee-validate';
import { vuetify } from '@/plugins/vuetify';

import { i18n } from '@/i18n';

import CTextField from '@/components/common/vuetify/c-text-field.vue';
import CPriorityField from '@/components/forms/fields/c-priority-field.vue';
import CNumberField from '@/components/forms/fields/compat/c-number-field.vue';

const stubs = {
  'c-text-field': createNumberInputStub('c-text-field'),
};

const selectTextField = wrapper => wrapper.find('input.c-text-field');

describe('c-number-field', () => {
  const factory = generateShallowRenderer(CNumberField, { stubs });

  it('Value changed after trigger the input', () => {
    const wrapper = factory();
    const textField = selectTextField(wrapper);

    const newValue = Faker.datatype.number();

    textField.setValue(newValue);

    expect(wrapper).toEmitInput(newValue);
  });

  it.each(['append', 'append-inner'])('forwards the %s slot', (slot) => {
    const wrapper = factory({
      stubs: {
        'c-text-field': {
          template: `<div><slot name="${slot}" /></div>`,
        },
      },
      slots: {
        [slot]: '<span class="priority-help">Priority help</span>',
      },
    });

    expect(wrapper.find('.priority-help').exists()).toBe(true);
  });

  it('renders the priority help through both wrappers inside the actual field', () => {
    const wrapper = mount(CPriorityField, {
      props: { modelValue: 1, min: 1, required: true },
      slots: { 'append-inner': '<span class="priority-help">Priority help</span>' },
      global: {
        plugins: [createPinia(), i18n, vuetify, [VeeValidate, { i18n }]],
        components: { CNumberField, CTextField },
      },
    });

    expect(wrapper.get('.v-field__append-inner .priority-help').text()).toBe('Priority help');
    expect(wrapper.find('.v-input__append .priority-help').exists()).toBe(false);
    expect(wrapper.get('input[type="number"]').element.value).toBe('1');
    wrapper.unmount();
  });
});
