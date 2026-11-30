import { generateShallowRenderer } from '@unit/utils/vue';
import { nextTick } from 'vue';

import { WIDGET_COLORS_MODES } from '@/constants';

import { formToWidgetColors, widgetColorsToForm } from '@/helpers/entities/widget/colors';

import WidgetColorsCustomForm from '@/components/sidebars/form/fields/widget-colors-custom-form.vue';
import WidgetColorsForm from '@/components/sidebars/form/fields/widget-colors-form.vue';

const CSelectStub = {
  name: 'CSelect',
  props: ['modelValue'],
  emits: ['update:modelValue'],
  template: '<div />',
};

describe('widget-colors-form', () => {
  const factory = generateShallowRenderer(WidgetColorsForm, {
    stubs: {
      'widget-settings-item': { template: '<div><slot /></div>' },
      'expand-transition': { template: '<div><slot /></div>' },
      'c-select': CSelectStub,
    },
  });
  const createForm = (modelValue = widgetColorsToForm()) => {
    const wrapper = factory({ props: { modelValue } });
    const updateModel = async (component, value) => {
      component.vm.$emit('update:modelValue', value);
      await nextTick();
      const updatedModel = wrapper.emitted('update:modelValue').at(-1)[0];

      await wrapper.setProps({ modelValue: updatedModel });
    };

    return {
      wrapper,
      setMode: mode => updateModel(wrapper.getComponent(CSelectStub), mode),
      setCustomColors: colors => updateModel(wrapper.getComponent(WidgetColorsCustomForm), colors),
    };
  };

  it('changes only the mode and preserves edits across repeated mode changes', async () => {
    const initialColors = widgetColorsToForm({
      table: { background: '#123456' },
      widget: { title_background: '#456789' },
    });
    const { wrapper, setMode, setCustomColors } = createForm(initialColors);

    await setMode(WIDGET_COLORS_MODES.custom);

    expect(wrapper.props('modelValue')).toEqual({
      mode: WIDGET_COLORS_MODES.custom,
      table: initialColors.table,
      widget: initialColors.widget,
    });

    const customColors = widgetColorsToForm({
      mode: WIDGET_COLORS_MODES.custom,
      table: { background: '#abcdef', hover_row: true, hover_row_color: '#112233' },
      widget: { title_background: '#fedcba', border: true, border_color: '#556677', border_radius: 12 },
    });

    await setCustomColors(customColors);
    const customForm = wrapper.getComponent(WidgetColorsCustomForm).vm;

    for (let iteration = 0; iteration < 2; iteration += 1) {
      await setMode(WIDGET_COLORS_MODES.theme);

      expect(wrapper.props('modelValue')).toEqual({ ...customColors, mode: WIDGET_COLORS_MODES.theme });
      expect(formToWidgetColors(wrapper.props('modelValue'))).toEqual({ mode: WIDGET_COLORS_MODES.theme });

      await setMode(WIDGET_COLORS_MODES.custom);

      expect(wrapper.getComponent(WidgetColorsCustomForm).vm).toBe(customForm);
      expect(wrapper.getComponent(WidgetColorsCustomForm).props('modelValue')).toEqual(customColors);
    }

    wrapper.unmount();
  });

  it('preserves existing custom colors when opening settings in custom mode', async () => {
    const customColors = widgetColorsToForm({
      mode: WIDGET_COLORS_MODES.custom,
      table: { background: '#abcdef' },
      widget: { content_background: '#fedcba', border_radius: 0 },
    });
    const { wrapper, setMode } = createForm(customColors);

    await setMode(WIDGET_COLORS_MODES.theme);
    await setMode(WIDGET_COLORS_MODES.custom);

    expect(wrapper.getComponent(WidgetColorsCustomForm).props('modelValue')).toEqual(customColors);
    wrapper.unmount();
  });

  it('uses saved values after closing and reopening settings in theme mode', async () => {
    const first = createForm();

    await first.setMode(WIDGET_COLORS_MODES.custom);
    await first.setCustomColors(widgetColorsToForm({
      mode: WIDGET_COLORS_MODES.custom,
      widget: { title_background: '#abcdef' },
    }));
    await first.setMode(WIDGET_COLORS_MODES.theme);
    const savedColors = formToWidgetColors(first.wrapper.props('modelValue'));
    first.wrapper.unmount();

    const reopened = createForm(widgetColorsToForm(savedColors));
    await reopened.setMode(WIDGET_COLORS_MODES.custom);

    expect(savedColors).toEqual({ mode: WIDGET_COLORS_MODES.theme });
    expect(reopened.wrapper.props('modelValue')).toEqual({
      ...widgetColorsToForm(savedColors),
      mode: WIDGET_COLORS_MODES.custom,
    });
    reopened.wrapper.unmount();
  });
});
