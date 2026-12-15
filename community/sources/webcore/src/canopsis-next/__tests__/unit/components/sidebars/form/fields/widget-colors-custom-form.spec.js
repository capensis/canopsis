import { generateShallowRenderer } from '@unit/utils/vue';

import WidgetColorsCustomForm from '@/components/sidebars/form/fields/widget-colors-custom-form.vue';

describe('widget-colors-custom-form', () => {
  const factory = generateShallowRenderer(WidgetColorsCustomForm);

  it.each([undefined, 0, 12])('enables a border with radius %s while keeping the enabled flag boolean', (radius) => {
    const wrapper = factory({
      props: {
        modelValue: {
          widget: { border: { enabled: false, color: '#123456', radius } },
        },
      },
    });

    wrapper.vm.updateWidgetBorder(true);

    expect(wrapper.emitted('update:modelValue')[0][0].widget.border).toEqual({
      enabled: true,
      color: '#123456',
      radius: radius || 5,
    });
  });

  it('keeps the configured radius when disabling the border', () => {
    const wrapper = factory({
      props: {
        modelValue: {
          widget: { border: { enabled: true, color: '#123456', radius: 12 } },
        },
      },
    });

    wrapper.vm.updateWidgetBorder(false);

    expect(wrapper.emitted('update:modelValue')[0][0].widget.border).toEqual({
      enabled: false,
      color: '#123456',
      radius: 12,
    });
  });
});
