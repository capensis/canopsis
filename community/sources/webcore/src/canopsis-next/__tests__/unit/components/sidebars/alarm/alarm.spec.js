import { createButtonStub } from '@unit/stubs/button';
import { createInputStub } from '@unit/stubs/input';
import { mockSidebar } from '@unit/utils/mock-hooks';
import {
  createSettingsMocks,
  getWidgetRequestWithNewProperty,
  getWidgetRequestWithNewParametersProperty,
  submitWithExpects,
} from '@unit/utils/settings';
import {
  createMockedStoreModules,
  createTemplateVarsModule,
  createEntityInfoPropertyModule,
  createCommentTemplateModule,
} from '@unit/utils/store';
import { generateShallowRenderer } from '@unit/utils/vue';
import { flushPromises } from '@vue/test-utils';
import AxiosMockAdapter from 'axios-mock-adapter';
import Faker from 'faker';
import { omit, map } from 'lodash';

import { API_ROUTES } from '@/config';
import {
  ALARMS_OPENED_VALUES,
  EXPORT_CSV_DATETIME_FORMATS,
  CSV_SEPARATORS,
  SORT_ORDERS,
  TIME_UNITS,
  USER_PERMISSIONS,
  SIDE_BARS,
  COLOR_INDICATOR_TYPES,
  CUSTOM_WIDGET_TEMPLATE,
  DEFAULT_TICKET_FORMATS_WIDGET_TEMPLATE_TITLE,
  WIDGET_TYPES,
  WIDGET_TEMPLATES_TYPES,
  AVAILABILITY_SHOW_TYPE,
  QUICK_RANGES,
} from '@/constants';

import ClickOutside from '@/services/click-outside';
import request from '@/services/request';

import { formToWidgetColumns, widgetColumnToForm } from '@/helpers/entities/widget/column/form';
import {
  generateDefaultAlarmListWidget,
  widgetToForm,
  formToWidget,
  getEmptyWidgetByType,
  widgetParametersToForm,
  formToWidgetParameters,
} from '@/helpers/entities/widget/form';
import { alarmListChartToForm, formToAlarmListChart } from '@/helpers/entities/widget/forms/alarm';
import { availabilityFieldToForm } from '@/helpers/entities/widget/forms/availability';
import { formToWidgetSortColumns } from '@/helpers/entities/widget/sort-column/form';

import AlarmSettings from '@/components/sidebars/alarm/alarm.vue';

const stubs = {
  'widget-settings': true,
  'widget-settings-item': true,
  'widget-settings-group': true,
  'field-title': createInputStub('field-title'),
  'field-periodic-refresh': createInputStub('field-periodic-refresh'),
  'field-default-sort-columns-with-template': createInputStub(
    'field-default-sort-columns-with-template',
  ),
  'field-columns': createInputStub('field-columns'),
  'field-default-elements-per-page': createInputStub('field-default-elements-per-page'),
  'field-opened-resolved-filter': createInputStub('field-opened-resolved-filter'),
  'field-filters': createInputStub('field-filters'),
  'field-root-cause-settings': createInputStub('field-root-cause-settings'),
  'field-availability-graph-settings': createInputStub('field-availability-graph-settings'),
  'field-live-reporting': createInputStub('field-live-reporting'),
  'field-info-popup': createInputStub('field-info-popup'),
  'field-text-editor-with-template': createInputStub('field-text-editor-with-template'),
  'field-grid-range-size': createInputStub('field-grid-range-size'),
  'field-switcher': createInputStub('field-switcher'),
  'field-fast-action-output': createInputStub('field-fast-action-output'),
  'field-number': createInputStub('field-number'),
  'field-density': createInputStub('field-density'),
  'field-quick-alarm-actions': createInputStub('field-quick-alarm-actions'),
  'fast-pbehavior-form': createInputStub('fast-pbehavior-form'),
  'field-export-csv': createInputStub('field-export-csv'),
  'export-csv-form': createInputStub('export-csv-form'),
  'charts-form': createInputStub('charts-form'),
  'v-btn': createButtonStub('v-btn'),
};

const selectSwitcherFieldByTitle = (wrapper, title) =>
  wrapper.find(`input.field-switcher[title="${title}"]`);
const selectFieldTitle = wrapper => wrapper.find('input.field-title');
const selectFieldPeriodicRefresh = wrapper => wrapper.find('input.field-periodic-refresh');
const selectFieldDefaultSortColumnsWithTemplate = wrapper =>
  wrapper.find('input.field-default-sort-columns-with-template');
const selectFieldWidgetColumns = wrapper => wrapper.findAll('input.field-columns').at(0);
const selectFieldWidgetGroupColumns = wrapper => wrapper.findAll('input.field-columns').at(1);
const selectFieldServiceDependenciesColumns = wrapper =>
  wrapper.findAll('input.field-columns').at(2);
const selectFieldDefaultElementsPerPage = wrapper =>
  wrapper.find('input.field-default-elements-per-page');
const selectFieldOpenedResolvedFilter = wrapper =>
  wrapper.find('input.field-opened-resolved-filter');
const selectFieldFilters = wrapper => wrapper.find('input.field-filters');
const selectFieldLiveReporting = wrapper => wrapper.find('input.field-live-reporting');
const selectFieldInfoPopups = wrapper => wrapper.find('input.field-info-popup');
const selectFieldMoreInfo = wrapper =>
  wrapper.findAll('input.field-text-editor-with-template').at(1);
const selectFieldGridRangeSize = wrapper => wrapper.find('input.field-grid-range-size');
const selectFieldClearFilterDisabled = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Allow clearing the selected filter');
const selectFieldHtmlEnabledSwitcher = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'HTML enabled on timeline');
const selectFieldOpenExpandPanelByDoubleClickSwitcher = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Open expandable panel on double click alarm');
const selectFieldAckNoteRequired = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Ack - note field required');
const selectFieldMultiAckEnabled = wrapper => selectSwitcherFieldByTitle(wrapper, 'Multiple ack');
const selectFieldFastAckOutput = wrapper => wrapper.findAll('input.field-fast-action-output').at(0);
const selectFieldFastCancelOutput = wrapper =>
  wrapper.findAll('input.field-fast-action-output').at(1);
const selectFieldSnoozeNoteRequired = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Snooze - note field required');
const selectFieldRemoveAlarmsFromMetaAlarmCommentRequired = wrapper =>
  selectSwitcherFieldByTitle(
    wrapper,
    'Remove alarms from manual meta alarm - comment field required',
  );
const selectFieldExportCsvForm = wrapper => wrapper.find('input.field-export-csv');
const selectFieldStickyHeader = wrapper => selectSwitcherFieldByTitle(wrapper, 'Sticky header');
const selectFieldStickyHorizontalScroll = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Sticky horizontal scroll');
const selectFieldKioskHideActions = wrapper => selectSwitcherFieldByTitle(wrapper, 'Hide actions');
const selectFieldKioskHideMassSelection = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Hide mass selection');
const selectFieldKioskHideToolbar = wrapper => selectSwitcherFieldByTitle(wrapper, 'Hide toolbar');
const selectFieldActionsAllowWithOkState = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Actions allowed when state OK');
const selectFieldKeepSelectedAfterAction = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Keep selected after action');
const selectFieldCorrelationEnabled = wrapper => selectSwitcherFieldByTitle(wrapper, 'Correlation');
const selectFieldRootCauseSettings = wrapper => wrapper.find('.field-root-cause-settings');
const selectFieldAvailabilityGraphSettings = wrapper =>
  wrapper.find('.field-availability-graph-settings');
const selectFieldQuickActions = wrapper => wrapper.findAll('.field-quick-alarm-actions').at(0);
const selectFieldQuickMassActions = wrapper => wrapper.findAll('.field-quick-alarm-actions').at(1);
const selectFieldHideMassActions = wrapper =>
  selectSwitcherFieldByTitle(wrapper, 'Hide massive actions under more button');
const selectChartsForm = wrapper => wrapper.findAll('input.charts-form').at(0);

const emitInputStubEvent = (wrapper, event, ...args) =>
  wrapper.element.__vueParentComponent.proxy.$emit(event, ...args);

describe('alarm', () => {
  const parentComponent = {
    provide: {
      $clickOutside: new ClickOutside(),
    },
  };

  const factory = generateShallowRenderer(AlarmSettings, {
    stubs,
    parentComponent,
  });

  const $sidebar = mockSidebar();

  const {
    createWidget,
    updateWidget,
    fetchActiveView,
    fetchUserPreference,
    activeViewModule,
    widgetModule,
    authModule,
    userPreferenceModule,
    widgetTemplateModule,
    serviceModule,
    infosModule,
  } = createSettingsMocks();

  const { templateVarsModule } = createTemplateVarsModule();
  const { entityInfoPropertyModule } = createEntityInfoPropertyModule();
  const { commentTemplateModule } = createCommentTemplateModule();

  const widget = {
    ...generateDefaultAlarmListWidget(),

    _id: '3f8dba7c-f39e-42ae-912c-e78cb39669c5',
    tab: Faker.datatype.string(),
  };

  widget.parameters.usedAlarmProperties = [
    'v.connector',
    'v.connector_name',
    'v.component',
    'v.resource',
    'v.output',
    'extra_details',
    'v.state.val',
    'v.status.val',
  ];
  widget.parameters.moreInfoTemplate = '';

  const sidebar = {
    id: 'test-sidebar-id',
    name: SIDE_BARS.alarmSettings,
    config: {
      widget,
    },
    hidden: false,
  };

  const store = createMockedStoreModules([
    activeViewModule,
    widgetModule,
    userPreferenceModule,
    authModule,
    userPreferenceModule,
    widgetTemplateModule,
    entityInfoPropertyModule,
    serviceModule,
    infosModule,
    templateVarsModule,
    commentTemplateModule,
  ]);

  const timestamp = 1386435600000;

  beforeAll(() => vi.useFakeTimers({ now: timestamp }));

  afterEach(() => {
    createWidget.mockReset();
    updateWidget.mockReset();
    fetchActiveView.mockReset();
    fetchUserPreference.mockReset();
  });

  test('Create widget with default parameters', async () => {
    const localWidget = getEmptyWidgetByType(WIDGET_TYPES.alarmList);

    localWidget.tab = Faker.datatype.string();

    const wrapper = factory({
      store,
      propsData: {
        sidebar: {
          ...sidebar,

          config: {
            widget: localWidget,
          },
        },
      },
      mocks: {
        $sidebar,
      },
    });

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: createWidget,
      expectData: {
        data: {
          ...formToWidget(widgetToForm(localWidget)),

          tab: localWidget.tab,
        },
      },
    });
  });

  test('Create widget with the fetched default ticket formats template', async () => {
    const localWidget = getEmptyWidgetByType(WIDGET_TYPES.alarmList);
    const axiosMockAdapter = new AxiosMockAdapter(request);
    const defaultTicketFormatsTemplate = {
      _id: 'installation-specific-default-template-id',
      title: DEFAULT_TICKET_FORMATS_WIDGET_TEMPLATE_TITLE,
      type: WIDGET_TEMPLATES_TYPES.ticketFormats,
      formats: ['^INC-[0-9]+$'],
    };

    localWidget.tab = Faker.datatype.string();
    axiosMockAdapter.onGet(API_ROUTES.widgetTemplate).reply(200, {
      data: [defaultTicketFormatsTemplate],
    });

    const wrapper = factory({
      store,
      propsData: {
        sidebar: {
          ...sidebar,
          config: { widget: localWidget },
        },
      },
      mocks: { $sidebar },
    });

    await flushPromises();

    expect(wrapper.vm.$.setupState.form.parameters.associateTicket.formatsTemplate).toBe(
      defaultTicketFormatsTemplate._id,
    );

    const expectedWidget = formToWidget(widgetToForm(localWidget));

    expectedWidget.parameters.associateTicket = {
      formats: defaultTicketFormatsTemplate.formats,
      formatsTemplate: defaultTicketFormatsTemplate._id,
    };
    expectedWidget.tab = localWidget.tab;

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: createWidget,
      expectData: { data: expectedWidget },
    });

    axiosMockAdapter.restore();
  });

  test('Keep explicitly configured custom ticket formats', async () => {
    const localWidget = getEmptyWidgetByType(WIDGET_TYPES.alarmList);
    const axiosMockAdapter = new AxiosMockAdapter(request);

    localWidget.parameters.associateTicket = { formats: ['^CUSTOM-[0-9]+$'] };
    axiosMockAdapter.onGet(API_ROUTES.widgetTemplate).reply(200, {
      data: [{
        _id: 'installation-specific-default-template-id',
        title: DEFAULT_TICKET_FORMATS_WIDGET_TEMPLATE_TITLE,
        type: WIDGET_TEMPLATES_TYPES.ticketFormats,
        formats: ['^DEFAULT-[0-9]+$'],
      }],
    });

    const wrapper = factory({
      store,
      propsData: {
        sidebar: {
          ...sidebar,
          config: { widget: localWidget },
        },
      },
      mocks: { $sidebar },
    });

    await flushPromises();

    const { associateTicket } = wrapper.vm.$.setupState.form.parameters;

    expect(associateTicket.formatsTemplate).toBe(CUSTOM_WIDGET_TEMPLATE);
    expect(map(associateTicket.formats, 'value')).toEqual(['^CUSTOM-[0-9]+$']);

    axiosMockAdapter.restore();
  });

  test('Duplicate widget without changes', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar: {
          ...sidebar,

          config: {
            widget,
            duplicate: true,
          },
        },
      },
      mocks: {
        $sidebar,
      },
    });

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: createWidget,
      expectData: {
        data: omit(widget, ['_id']),
      },
    });
  });

  test('Title changed after trigger field title', async () => {
    const newTitle = Faker.datatype.string();

    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldTitle = selectFieldTitle(wrapper);

    fieldTitle.setValue(newTitle);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'title', newTitle),
      },
    });
  });

  test('Periodic refresh changed after trigger field periodic refresh', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const periodicRefresh = {
      enabled: Faker.datatype.boolean(),
      value: Faker.datatype.number(),
      unit: Faker.datatype.string(),
    };

    emitInputStubEvent(selectFieldPeriodicRefresh(wrapper), 'update:modelValue', periodicRefresh);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'periodic_refresh',
          periodicRefresh,
        ),
      },
    });
  });

  test('Live watching changed after trigger field periodic refresh', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const liveWatching = Faker.datatype.boolean();

    emitInputStubEvent(selectFieldPeriodicRefresh(wrapper), 'update:live-watching', liveWatching);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'liveWatching', liveWatching),
      },
    });
  });

  test('Default sort column changed after trigger field default sort column', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldDefaultSortColumnsWithTemplate = selectFieldDefaultSortColumnsWithTemplate(wrapper);

    const sort = [
      {
        sort_by: Faker.datatype.string(),
        sort: SORT_ORDERS.desc,
      },
    ];

    fieldDefaultSortColumnsWithTemplate.triggerCustomEvent('input', sort);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'sort',
          formToWidgetSortColumns(sort),
        ),
      },
    });
  });

  test('Widget columns changed after trigger field columns', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldColumns = selectFieldWidgetColumns(wrapper);

    const columns = [
      {
        ...widgetColumnToForm(),

        value: Faker.datatype.string(),
      },
    ];

    fieldColumns.triggerCustomEvent('input', columns);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'parameters', {
          ...widget.parameters,
          widgetColumns: formToWidgetColumns(columns),
          usedAlarmProperties: [],
        }),
      },
    });
  });

  test('Widget columns with `alarm.` prefix changed after trigger field columns', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldColumns = selectFieldWidgetColumns(wrapper);

    const columns = [
      {
        ...widgetColumnToForm(),

        label: Faker.datatype.string(),
        value: `alarm.${Faker.datatype.string()}`,
        isHtml: false,
        colorIndicator: COLOR_INDICATOR_TYPES.state,
      },
    ];

    fieldColumns.triggerCustomEvent('input', columns);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'parameters', {
          ...widget.parameters,
          widgetColumns: formToWidgetColumns(columns),
          usedAlarmProperties: [],
        }),
      },
    });
  });

  test('Widget group columns changed after trigger field columns', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldColumns = selectFieldWidgetGroupColumns(wrapper);

    const columns = [
      {
        ...widgetColumnToForm(),

        label: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    fieldColumns.triggerCustomEvent('input', columns);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'widgetGroupColumns',
          formToWidgetColumns(columns),
        ),
      },
    });
  });

  test('Service dependencies columns changed after trigger field columns', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldColumns = selectFieldServiceDependenciesColumns(wrapper);

    const columns = [
      {
        ...widgetColumnToForm(),

        label: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    fieldColumns.triggerCustomEvent('input', columns);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'serviceDependenciesColumns',
          formToWidgetColumns(columns),
        ),
      },
    });
  });

  test('Default elements per page changed after trigger field default elements per page', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldDefaultElementsPerPage = selectFieldDefaultElementsPerPage(wrapper);

    const itemsPerPage = Faker.datatype.number();

    fieldDefaultElementsPerPage.triggerCustomEvent('input', itemsPerPage);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'itemsPerPage', itemsPerPage),
      },
    });
  });

  test('Opened changed after trigger opened and resolved field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldOpenedResolvedFilter = selectFieldOpenedResolvedFilter(wrapper);

    fieldOpenedResolvedFilter.triggerCustomEvent('input', ALARMS_OPENED_VALUES.all);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'opened', ALARMS_OPENED_VALUES.all),
      },
    });
  });

  test('Filters changed after trigger update:filters on filters field', async () => {
    const wrapper = factory({
      store: createMockedStoreModules([
        activeViewModule,
        widgetModule,
        userPreferenceModule,
        widgetTemplateModule,
        serviceModule,
        entityInfoPropertyModule,
        infosModule,
        templateVarsModule,
        commentTemplateModule,
        {
          ...authModule,
          getters: {
            currentUserPermissionsById: {
              [USER_PERMISSIONS.business.alarmsList.actions.filter]: {
                actions: [],
              },
            },
          },
        },
      ]),
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldFilters = selectFieldFilters(wrapper);

    const filters = [
      {
        title: Faker.datatype.string(),
        filter: Faker.helpers.createTransaction(),
      },
    ];

    fieldFilters.triggerCustomEvent('update:filters', filters);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'filters', filters),
      },
    });
  });

  test('Filter changed after trigger input on filters field', async () => {
    const wrapper = factory({
      store: createMockedStoreModules([
        activeViewModule,
        widgetModule,
        userPreferenceModule,
        widgetTemplateModule,
        serviceModule,
        entityInfoPropertyModule,
        infosModule,
        templateVarsModule,
        commentTemplateModule,
        {
          ...authModule,
          getters: {
            currentUserPermissionsById: {
              [USER_PERMISSIONS.business.alarmsList.actions.filter]: {
                actions: [],
              },
            },
          },
        },
      ]),
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldFilters = selectFieldFilters(wrapper);

    const filter = {
      title: Faker.datatype.string(),
      filter: Faker.helpers.createTransaction(),
    };

    fieldFilters.triggerCustomEvent('input', filter);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'mainFilter', filter),
      },
    });
  });

  test('Live reporting changed after trigger live reporting field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldLiveReporting = selectFieldLiveReporting(wrapper);

    const liveReporting = {
      tstart: 1,
      tstop: 2,
    };

    fieldLiveReporting.triggerCustomEvent('input', liveReporting);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'liveReporting', liveReporting),
      },
    });
  });

  test('Info popup changed after trigger info popup field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldInfoPopups = selectFieldInfoPopups(wrapper);

    const infoPopups = [
      {
        column: 'alarm.v.connector',
        template: 'Info popup',
      },
    ];

    fieldInfoPopups.triggerCustomEvent('input', infoPopups);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'infoPopups', infoPopups),
      },
    });
  });

  test('More info template changed after trigger text field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldTextEditor = selectFieldMoreInfo(wrapper);

    const moreInfoTemplate = 'More info template';
    const moreInfoTemplateTemplate = 'template-id';

    emitInputStubEvent(fieldTextEditor, 'update:modelValue', moreInfoTemplate);
    emitInputStubEvent(fieldTextEditor, 'update:template', moreInfoTemplateTemplate);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'parameters', {
          ...widget.parameters,
          moreInfoTemplate,
          moreInfoTemplateTemplate,
        }),
      },
    });
  });

  test('Grid range changed after trigger grid range field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldGridRangeSize = selectFieldGridRangeSize(wrapper);

    const expandGridRangeSize = [1, 11];

    fieldGridRangeSize.triggerCustomEvent('input', expandGridRangeSize);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'expandGridRangeSize',
          expandGridRangeSize,
        ),
      },
    });
  });

  test('Clear filter disabled changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldHtmlEnabledSwitcher = selectFieldClearFilterDisabled(wrapper);

    const clearFilterEnabled = Faker.datatype.boolean();

    fieldHtmlEnabledSwitcher.triggerCustomEvent('input', clearFilterEnabled);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'clearFilterEnabled',
          clearFilterEnabled,
        ),
      },
    });
  });

  test('Root cause settings changed after trigger root cause settings field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const newParameters = {
      ...widget.parameters,
      showRootCauseByStateClick: false,
      rootCauseColorIndicator: COLOR_INDICATOR_TYPES.impactState,
    };
    selectFieldRootCauseSettings(wrapper).triggerCustomEvent('input', newParameters);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(
          widget,
          'parameters',
          formToWidgetParameters({
            type: WIDGET_TYPES.alarmList,
            parameters: newParameters,
          }),
        ),
      },
    });
  });

  test('Availability field changed after trigger availability settings field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const newAvailability = availabilityFieldToForm({
      enabled: true,
      default_time_range: QUICK_RANGES.yesterday.value,
      default_show_type: AVAILABILITY_SHOW_TYPE.duration,
    });
    selectFieldAvailabilityGraphSettings(wrapper).triggerCustomEvent('input', newAvailability);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'availability', newAvailability),
      },
    });
  });

  test('Html enabled on timeline changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldHtmlEnabledSwitcher = selectFieldHtmlEnabledSwitcher(wrapper);

    const isHtmlEnabledOnTimeLine = Faker.datatype.boolean();

    fieldHtmlEnabledSwitcher.triggerCustomEvent('input', isHtmlEnabledOnTimeLine);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isHtmlEnabledOnTimeLine',
          isHtmlEnabledOnTimeLine,
        ),
      },
    });
  });

  test('Open expandable panel on double click alarm changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldOpenExpandPanelByDoubleClickSwitcher =
      selectFieldOpenExpandPanelByDoubleClickSwitcher(wrapper);

    const openExpandPanelByDoubleClick = Faker.datatype.boolean();

    fieldOpenExpandPanelByDoubleClickSwitcher.triggerCustomEvent(
      'input',
      openExpandPanelByDoubleClick,
    );

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'openExpandPanelByDoubleClick',
          openExpandPanelByDoubleClick,
        ),
      },
    });
  });

  test('Ack note required changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldAckNoteRequired = selectFieldAckNoteRequired(wrapper);

    const isAckNoteRequired = Faker.datatype.boolean();

    fieldAckNoteRequired.triggerCustomEvent('input', isAckNoteRequired);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isAckNoteRequired',
          isAckNoteRequired,
        ),
      },
    });
  });

  test('Multi ack enabled changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldAckNoteRequired = selectFieldMultiAckEnabled(wrapper);

    const isMultiAckEnabled = Faker.datatype.boolean();

    fieldAckNoteRequired.triggerCustomEvent('input', isMultiAckEnabled);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isMultiAckEnabled',
          isMultiAckEnabled,
        ),
      },
    });
  });

  test('Fast ack output changed after trigger fast ack output field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldFastAckOutput = selectFieldFastAckOutput(wrapper);

    const fastAckOutput = {
      enabled: true,
      output: Faker.datatype.string(),
    };

    fieldFastAckOutput.triggerCustomEvent('input', fastAckOutput);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'fastAckOutput', fastAckOutput),
      },
    });
  });

  test('Fast cancel output changed after trigger fast cancel output field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldFastCancelOutput = selectFieldFastCancelOutput(wrapper);

    const fastAckOutput = {
      enabled: true,
      output: Faker.datatype.string(),
    };

    fieldFastCancelOutput.triggerCustomEvent('input', fastAckOutput);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'fastCancelOutput', fastAckOutput),
      },
    });
  });

  test('Snooze note required changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldSnoozeNoteRequired = selectFieldSnoozeNoteRequired(wrapper);

    const isSnoozeNoteRequired = Faker.datatype.boolean();

    fieldSnoozeNoteRequired.triggerCustomEvent('input', isSnoozeNoteRequired);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isSnoozeNoteRequired',
          isSnoozeNoteRequired,
        ),
      },
    });
  });

  test('Remove alarms from meta alarms comment required changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const isRemoveAlarmsFromMetaAlarmCommentRequired = Faker.datatype.boolean();

    selectFieldRemoveAlarmsFromMetaAlarmCommentRequired(wrapper).triggerCustomEvent(
      'input',
      isRemoveAlarmsFromMetaAlarmCommentRequired,
    );

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isRemoveAlarmsFromMetaAlarmCommentRequired',
          isRemoveAlarmsFromMetaAlarmCommentRequired,
        ),
      },
    });
  });

  test('Export parameters changed after trigger export csv form', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldExportCsvForm = selectFieldExportCsvForm(wrapper);

    const exportProperties = {
      ...widgetParametersToForm(widget),
      exportCsvSeparator: CSV_SEPARATORS.semicolon,
      exportCsvDatetimeFormat: EXPORT_CSV_DATETIME_FORMATS.datetimeSeconds.value,
      widgetExportColumns: [],
    };

    emitInputStubEvent(fieldExportCsvForm, 'update:modelValue', exportProperties);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(
          widget,
          'parameters',
          formToWidgetParameters({
            type: WIDGET_TYPES.alarmList,
            parameters: exportProperties,
          }),
        ),
      },
    });
  });

  test('Sticky header changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldStickyHeader = selectFieldStickyHeader(wrapper);

    const stickyHeader = Faker.datatype.boolean();

    fieldStickyHeader.triggerCustomEvent('input', stickyHeader);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'sticky_header', stickyHeader),
      },
    });
  });

  test('Sticky horizontal scroll changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldStickyHeader = selectFieldStickyHorizontalScroll(wrapper);

    const stickyHorizontalScroll = Faker.datatype.boolean();

    fieldStickyHeader.triggerCustomEvent('input', stickyHorizontalScroll);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'sticky_horizontal_scroll',
          stickyHorizontalScroll,
        ),
      },
    });
  });

  /**
   * @link https://git.canopsis.net/canopsis/canopsis-pro/-/issues/4390
   */
  test('Invalid periodic refresh converted to valid object', async () => {
    const periodicRefresh = {
      value: 1,
      unit: {},
      enabled: false,
    };
    const wrapper = factory({
      store,
      propsData: {
        sidebar: {
          ...sidebar,

          config: {
            widget: {
              ...widget,
              parameters: {
                ...widget.parameters,
                periodic_refresh: periodicRefresh,
              },
            },
          },
        },
      },
      mocks: {
        $sidebar,
      },
    });

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'periodic_refresh', {
          ...periodicRefresh,
          unit: TIME_UNITS.second,
        }),
      },
    });
  });

  test('Kiosk fields changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldKioskHideActions = selectFieldKioskHideActions(wrapper);
    const fieldKioskHideMassSelection = selectFieldKioskHideMassSelection(wrapper);
    const fieldKioskHideToolbar = selectFieldKioskHideToolbar(wrapper);

    const hideActions = Faker.datatype.boolean();
    const hideMassSelection = Faker.datatype.boolean();
    const hideToolbar = Faker.datatype.boolean();

    fieldKioskHideActions.triggerCustomEvent('input', hideActions);
    fieldKioskHideMassSelection.triggerCustomEvent('input', hideMassSelection);
    fieldKioskHideToolbar.triggerCustomEvent('input', hideToolbar);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'kiosk', {
          hideActions,
          hideMassSelection,
          hideToolbar,
        }),
      },
    });
  });

  test('Actions allowed with state ok changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const isActionsAllowWithOkState = Faker.datatype.boolean();

    selectFieldActionsAllowWithOkState(wrapper).triggerCustomEvent(
      'input',
      isActionsAllowWithOkState,
    );

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isActionsAllowWithOkState',
          isActionsAllowWithOkState,
        ),
      },
    });
  });

  test('Keep selected after action changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const keepSelectedAfterAction = Faker.datatype.boolean();

    selectFieldKeepSelectedAfterAction(wrapper).triggerCustomEvent(
      'input',
      keepSelectedAfterAction,
    );

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'keepSelectedAfterAction',
          keepSelectedAfterAction,
        ),
      },
    });
  });

  test('Correlation enabled changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const isCorrelationEnabled = Faker.datatype.boolean();

    selectFieldCorrelationEnabled(wrapper).triggerCustomEvent('input', isCorrelationEnabled);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'isCorrelationEnabled',
          isCorrelationEnabled,
        ),
      },
    });
  });

  test('Charts fields changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const chartsForm = selectChartsForm(wrapper);
    const newCharts = [formToAlarmListChart(alarmListChartToForm())];

    chartsForm.triggerCustomEvent('input', newCharts);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'charts', newCharts),
      },
    });
  });

  test('Quick actions changed after trigger field quick alarm actions', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldQuickActions = selectFieldQuickActions(wrapper);
    const newQuickActions = [
      {
        key: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    fieldQuickActions.triggerCustomEvent('input', newQuickActions);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'quickActions',
          map(newQuickActions, 'value'),
        ),
      },
    });
  });

  test('Quick mass actions changed after trigger field quick alarm actions', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldQuickMassActions = selectFieldQuickMassActions(wrapper);
    const newQuickMassActions = [
      {
        key: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    fieldQuickMassActions.triggerCustomEvent('input', newQuickMassActions);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(
          widget,
          'quickMassActions',
          map(newQuickMassActions, 'value'),
        ),
      },
    });
  });

  test('Quick actions template changed after trigger field quick alarm actions', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldQuickActions = selectFieldQuickActions(wrapper);
    const template = Faker.datatype.uuid();
    const value = [
      {
        key: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    emitInputStubEvent(fieldQuickActions, 'update:template', template, value);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'parameters', {
          ...widget.parameters,
          quickActionsTemplate: template,
          quickActions: map(value, 'value'),
        }),
      },
    });
  });

  test('Quick mass actions template changed after trigger field quick alarm actions', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldQuickMassActions = selectFieldQuickMassActions(wrapper);
    const template = Faker.datatype.uuid();
    const value = [
      {
        key: Faker.datatype.string(),
        value: Faker.datatype.string(),
      },
    ];

    emitInputStubEvent(fieldQuickMassActions, 'update:template', template, value);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewProperty(widget, 'parameters', {
          ...widget.parameters,
          quickMassActionsTemplate: template,
          quickMassActions: map(value, 'value'),
        }),
      },
    });
  });

  test('Hide mass actions changed after trigger switcher field', async () => {
    const wrapper = factory({
      store,
      propsData: {
        sidebar,
      },
      mocks: {
        $sidebar,
      },
    });

    const fieldHideMassActions = selectFieldHideMassActions(wrapper);
    const hideMassActions = Faker.datatype.boolean();

    fieldHideMassActions.triggerCustomEvent('input', hideMassActions);

    await submitWithExpects(wrapper, {
      fetchActiveView,
      hideSidebar: $sidebar.hide,
      widgetMethod: updateWidget,
      expectData: {
        id: widget._id,
        data: getWidgetRequestWithNewParametersProperty(widget, 'hideMassActions', hideMassActions),
      },
    });
  });
});
