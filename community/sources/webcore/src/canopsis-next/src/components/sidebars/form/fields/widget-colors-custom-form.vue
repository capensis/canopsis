<template>
  <div class="widget-colors-custom-form">
    <template v-if="withTable">
      <span class="widget-colors-custom-form__section-title text-subtitle-2">
        {{ t('theme.table.title') }}
      </span>

      <widget-settings-flat-item :title="t('theme.table.background')">
        <template #actions>
          <theme-color-picker-field
            :model-value="table.background"
            :color-label="t('common.text')"
            class="widget-colors-custom-form__color-picker"
            size="small"
            @update:model-value="updateField('table.background', $event)"
          />
        </template>
      </widget-settings-flat-item>
      <widget-settings-flat-item :title="t('theme.table.rowColor')">
        <template #actions>
          <theme-color-picker-field
            :model-value="table.row_color"
            :color-label="t('common.text')"
            class="widget-colors-custom-form__color-picker"
            size="small"
            @update:model-value="updateField('table.row_color', $event)"
          />
        </template>
      </widget-settings-flat-item>
      <widget-settings-flat-item>
        <template #title>
          <c-enabled-field
            :model-value="table.shift_row?.enabled"
            :label="t('theme.table.shiftRowColor')"
            density="comfortable"
            inline
            @update:model-value="updateField('table.shift_row.enabled', $event)"
          >
            <template #append>
              <c-help-icon :text="t('theme.table.shiftRowEnableHelpText')" icon="help" top />
            </template>
          </c-enabled-field>
        </template>
        <template #actions>
          <theme-color-picker-field
            v-if="table.shift_row?.enabled"
            :model-value="table.shift_row?.color"
            :color-label="t('common.text')"
            class="widget-colors-custom-form__color-picker"
            size="small"
            @update:model-value="updateField('table.shift_row.color', $event)"
          />
        </template>
      </widget-settings-flat-item>
      <widget-settings-flat-item :title="t('theme.table.hoverRowEnable')">
        <template #title>
          <c-enabled-field
            :model-value="table.hover_row?.enabled"
            :label="t('theme.table.hoverRowEnable')"
            density="comfortable"
            inline
            @update:model-value="updateField('table.hover_row.enabled', $event)"
          />
        </template>
        <template #actions>
          <theme-color-picker-field
            v-if="table.hover_row?.enabled"
            :model-value="table.hover_row?.color"
            :color-label="t('common.text')"
            class="widget-colors-custom-form__color-picker"
            size="small"
            @update:model-value="updateField('table.hover_row.color', $event)"
          />
        </template>
      </widget-settings-flat-item>
    </template>

    <span class="widget-colors-custom-form__section-title text-subtitle-2">
      {{ t('theme.widget.title') }}
    </span>

    <widget-settings-flat-item :title="t('theme.widget.titleBackground')">
      <template #actions>
        <theme-color-picker-field
          :model-value="widget.title_background"
          :color-label="t('common.text')"
          class="widget-colors-custom-form__color-picker"
          size="small"
          @update:model-value="updateField('widget.title_background', $event)"
        />
      </template>
    </widget-settings-flat-item>
    <widget-settings-flat-item :title="t('theme.widget.contentBackground')">
      <template #actions>
        <theme-color-picker-field
          :model-value="widget.content_background"
          :color-label="t('common.text')"
          class="widget-colors-custom-form__color-picker"
          size="small"
          @update:model-value="updateField('widget.content_background', $event)"
        />
      </template>
    </widget-settings-flat-item>
    <widget-settings-flat-item>
      <template #title>
        <c-enabled-field
          :model-value="widget.border?.enabled"
          :label="t('theme.widget.border')"
          density="comfortable"
          inline
          @update:model-value="updateWidgetBorder($event)"
        />
      </template>
      <template #actions>
        <div class="d-flex align-center ga-2">
          <c-number-field
            v-if="widget.border?.enabled"
            :value="widget.border?.radius"
            :label="t('theme.widget.borderRadius')"
            :min="0"
            class="widget-colors-custom-form__border-radius"
            hide-details
            @update:value="updateField('widget.border.radius', $event)"
          />
          <theme-color-picker-field
            :model-value="widget.border?.color"
            class="widget-colors-custom-form__color-picker"
            size="small"
            @update:model-value="updateField('widget.border.color', $event)"
          />
        </div>
      </template>
    </widget-settings-flat-item>

    <widget-table-colors-preview
      :table="tablePreview"
      :widget="widgetPreview"
      :with-table="withTable"
      class="widget-colors-custom-form__preview"
    />
  </div>
</template>

<script>
import { computed } from 'vue';

import { DEFAULT_WIDGET_BORDER_RADIUS } from '@/constants';

import { useModelField } from '@/hooks/form';
import { useI18n } from '@/hooks/i18n';

import ThemeColorPickerField from '@/components/other/theme/form/fields/theme-color-picker-field.vue';
import WidgetSettingsFlatItem from '@/components/sidebars/partials/widget-settings-flat-item.vue';
import WidgetTableColorsPreview from '@/components/widgets/partials/widget-table-colors-preview.vue';

export default {
  components: {
    ThemeColorPickerField,
    WidgetTableColorsPreview,
    WidgetSettingsFlatItem,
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
    const { updateField } = useModelField(props, emit);

    const table = computed(() => props.modelValue.table ?? {});
    const widget = computed(() => props.modelValue.widget ?? {});
    const tablePreview = computed(() => ({
      background: table.value.background,
      row_color: table.value.row_color,
      shift_row: table.value.shift_row,
      hover_row: table.value.hover_row,
    }));
    const widgetPreview = computed(() => ({
      title_background: widget.value.title_background,
      content_background: widget.value.content_background,
      border: widget.value.border,
    }));
    const updateWidgetBorder = (enabled) => {
      updateField('widget.border', {
        ...widget.value.border,
        enabled,
        radius: enabled && !widget.value.border?.radius
          ? DEFAULT_WIDGET_BORDER_RADIUS
          : widget.value.border?.radius ?? DEFAULT_WIDGET_BORDER_RADIUS,
      });
    };

    return {
      t,
      table,
      widget,
      updateField,
      tablePreview,
      widgetPreview,
      updateWidgetBorder,
    };
  },
};
</script>

<style lang="scss">
.widget-colors-custom-form {
  .widget-settings-flat-item {
    height: 64px;
    min-height: 64px;
    padding-top: 0;
    padding-bottom: 0;

    .v-list-item__content,
    .v-list-item-title {
      overflow: visible;
    }
  }

  .v-input {
    margin-top: 0 !important;
    margin-bottom: 0 !important;
  }

  &__section-title {
    display: block;
    margin: 16px 0 4px;
  }

  &__border-radius {
    flex: 0 0 88px;
    width: 88px;
    margin: 0 !important;

    input::-webkit-inner-spin-button {
      opacity: 1;
    }
  }

  &__color-picker .v-btn {
    margin: 0 !important;
    width: 54px;
  }

  &__preview {
    margin-top: 16px;
  }
}
</style>
