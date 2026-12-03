<template>
  <widget-settings-item :title="t('settings.colors.title')">
    <c-select
      v-model="mode"
      :items="colorModes"
      :label="t('settings.colors.title')"
      item-title="text"
      item-value="value"
      hide-details
      single-line
    />

    <v-expand-transition>
      <widget-colors-custom-form
        v-show="mode === WIDGET_COLORS_MODES.custom"
        :model-value="modelValue"
        :with-table="withTable"
        @update:model-value="$emit('update:modelValue', $event)"
      />
    </v-expand-transition>
  </widget-settings-item>
</template>

<script>
import { computed } from 'vue';

import { WIDGET_COLORS_MODES } from '@/constants';

import { useI18n } from '@/hooks/i18n';

import WidgetSettingsItem from '@/components/sidebars/partials/widget-settings-item.vue';

import WidgetColorsCustomForm from './widget-colors-custom-form.vue';

export default {
  components: {
    WidgetColorsCustomForm,
    WidgetSettingsItem,
  },

  props: {
    modelValue: {
      type: Object,
      required: true,
    },
    withTable: {
      type: Boolean,
      default: false,
    },
  },

  emits: ['update:modelValue'],

  setup(props, { emit }) {
    const { t } = useI18n();
    const mode = computed({
      get: () => props.modelValue.mode,
      set: value => emit('update:modelValue', { ...props.modelValue, mode: value }),
    });
    const colorModes = computed(() => [
      { value: WIDGET_COLORS_MODES.theme, text: t('settings.colors.theme') },
      { value: WIDGET_COLORS_MODES.custom, text: t('settings.colors.custom') },
    ]);

    return {
      t,
      mode,
      colorModes,
      WIDGET_COLORS_MODES,
    };
  },
};
</script>
