import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { defineComponent } from 'vue';
import { VApp, VColorPicker, VList, VSelect } from 'vuetify/components';

import { WIDGET_COLORS_MODES } from '@/constants';

import VeeValidate from '@/plugins/vee-validate';
import { vuetify } from '@/plugins/vuetify';

import { i18n } from '@/i18n';

import { widgetColorsToForm } from '@/helpers/entities/widget/colors';

import { useForm } from '@/hooks/form';

import CBtnWithError from '@/components/common/buttons/c-btn-with-error.vue';
import CLayout from '@/components/common/layout/c-layout.vue';
import CSelect from '@/components/common/vuetify/c-select.vue';
import CTextField from '@/components/common/vuetify/c-text-field.vue';
import CEnabledField from '@/components/forms/fields/c-enabled-field.vue';
import CColorPickerField from '@/components/forms/fields/color/c-color-picker-field.vue';
import CNumberField from '@/components/forms/fields/compat/c-number-field.vue';
import ThemeColorPickerField from '@/components/other/theme/form/fields/theme-color-picker-field.vue';
import WidgetColorsForm from '@/components/sidebars/form/fields/widget-colors-form.vue';

describe('widget-colors-form with real form fields', () => {
  let wrapper;

  afterEach(() => wrapper?.unmount());

  const createForm = ({ withTable = false, colors = {} } = {}) => {
    const Host = defineComponent({
      components: { VApp, VList, WidgetColorsForm },
      setup() {
        const { values } = useForm({
          initialValues: { colors: widgetColorsToForm(colors) },
        });

        return {
          values,
          withTable,
          updateColors: (colors) => {
            values.value.colors = colors;
          },
        };
      },
      template: `
        <v-app>
          <v-list>
            <widget-colors-form
              :model-value="values.colors"
              :with-table="withTable"
              @update:model-value="updateColors"
            />
          </v-list>
        </v-app>
      `,
    });
    wrapper = mount(Host, {
      global: {
        plugins: [createPinia(), i18n, vuetify, [VeeValidate, { i18n }]],
        components: { CSelect, CTextField, CEnabledField, CColorPickerField, CNumberField, CBtnWithError, CLayout },
        stubs: { 'c-help-icon': true, 'v-color-picker-canvas': true },
        provide: { $system: { theme: { colors: {} } } },
      },
    });
  };

  it('keeps edited color picker values while switching modes', async () => {
    createForm();
    const selectMode = async (mode) => {
      wrapper.getComponent(VSelect).vm.$emit('update:modelValue', mode);
      await flushPromises();
    };

    await selectMode(WIDGET_COLORS_MODES.custom);
    const pickers = wrapper.findAllComponents(CColorPickerField);
    expect(pickers).toHaveLength(3);
    const originalPickerElement = pickers[0].element;
    pickers[0].vm.shown = true;
    await flushPromises();
    await wrapper.getComponent(VColorPicker).get('input[aria-label="HEX value"]').setValue('#ABCDEF');
    await flushPromises();
    pickers[0].vm.shown = false;
    await flushPromises();
    pickers[1].vm.colorValue = '#123456';
    await flushPromises();

    await selectMode(WIDGET_COLORS_MODES.theme);
    await selectMode(WIDGET_COLORS_MODES.custom);

    const restored = wrapper.findAllComponents(CColorPickerField);
    expect(restored).toHaveLength(3);
    expect(restored[0].element).toBe(originalPickerElement);
    expect(restored[0].vm.colorValue).toBe('#ABCDEF');
    expect(restored[1].vm.colorValue).toBe('#123456');
    expect(wrapper.vm.values.colors.widget.title_background).toBe('#ABCDEF');
    expect(wrapper.vm.values.colors.widget.content_background).toBe('#123456');
  });

  it.each([undefined, 0])('enables the border with the default radius when the form radius is %s', async (radius) => {
    createForm({ withTable: true, colors: { widget: { border: false, border_radius: radius } } });
    const selectMode = async (mode) => {
      wrapper.getComponent(VSelect).vm.$emit('update:modelValue', mode);
      await flushPromises();
    };
    const borderSwitch = () => wrapper.get('input[aria-label="Set border"]');

    await selectMode(WIDGET_COLORS_MODES.custom);
    expect(borderSwitch().element.checked).toBe(false);

    await borderSwitch().setValue(true);
    await flushPromises();

    expect(borderSwitch().element.checked).toBe(true);
    expect(wrapper.vm.values.colors.widget.border).toMatchObject({ enabled: true, radius: 5 });
    await wrapper.get('input[type="number"]').setValue('12');
    await flushPromises();

    await borderSwitch().setValue(false);
    await flushPromises();
    expect(borderSwitch().element.checked).toBe(false);
    expect(wrapper.find('input[type="number"]').exists()).toBe(false);

    await borderSwitch().setValue(true);
    await flushPromises();
    expect(borderSwitch().element.checked).toBe(true);
    expect(wrapper.get('input[type="number"]').element.value).toBe('12');

    await selectMode(WIDGET_COLORS_MODES.theme);
    await selectMode(WIDGET_COLORS_MODES.custom);

    expect(borderSwitch().element.checked).toBe(true);
    expect(wrapper.get('input[type="number"]').element.value).toBe('12');
  });

  it('uses the theme color picker and sentence-case samples for every widget color', async () => {
    createForm({ withTable: true });
    wrapper.getComponent(VSelect).vm.$emit('update:modelValue', WIDGET_COLORS_MODES.custom);
    await flushPromises();

    const themePickers = wrapper.findAllComponents(ThemeColorPickerField);
    expect(themePickers).toHaveLength(5);
    const samples = themePickers.filter(picker => picker.props('colorLabel'));
    expect(samples).toHaveLength(4);
    samples.forEach((picker) => {
      expect(picker.props('colorLabel')).toBe('Text');
      expect(picker.get('.v-btn').text()).toBe('Text');
      expect(picker.get('.v-btn').element.matches('.theme-color-picker-field .v-btn')).toBe(true);
      expect(picker.getComponent(CColorPickerField).props('size')).toBe('small');
    });

    for (const label of ['Second table row', 'Change row color on hover', 'Set border']) {
      const input = wrapper.get(`input[aria-label="${label}"]`).element;
      const text = input.closest('.v-selection-control').querySelector('.v-label');
      expect(input.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
});
