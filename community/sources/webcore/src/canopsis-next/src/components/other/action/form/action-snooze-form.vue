<template>
  <c-layout column>
    <action-note-form
      :model-value="modelValue"
      :name="name"
      :depth="depth"
      :template-vars="templateVars"
      :with-template="withTemplate"
      @update:model-value="$emit('update:modelValue', $event)"
    />

    <c-form-block-row :label="t('common.duration')" :depth="depth">
      <c-duration-field
        v-model:duration="duration"
        :name="`${name}.duration`"
        :label="t('common.duration')"
        :min="MIN_DURATION_VALUE"
        required
      />
    </c-form-block-row>
  </c-layout>
</template>

<script>
import { computed } from 'vue';

import { MIN_DURATION_VALUE, TIME_UNITS } from '@/constants';

import { useI18n } from '@/hooks/i18n';

import ActionNoteForm from './action-note-form.vue';

export default {
  components: { ActionNoteForm },

  props: {
    modelValue: {
      type: Object,
      default: () => ({}),
    },
    name: {
      type: String,
      default: 'parameters',
    },
    depth: {
      type: Number,
      default: 0,
    },
    templateVars: {
      type: Object,
      default: () => ({}),
    },
    withTemplate: {
      type: Boolean,
      default: true,
    },
  },

  emits: ['update:modelValue'],

  setup(props, { emit }) {
    const { t } = useI18n();

    const duration = computed({
      get: () => props.modelValue.duration ?? { value: MIN_DURATION_VALUE, unit: TIME_UNITS.hour },
      set: value => emit('update:modelValue', {
          ...props.modelValue,
          duration: value,
        }),
    });

    return {
      t,
      duration,
      MIN_DURATION_VALUE,
    };
  },
};
</script>
