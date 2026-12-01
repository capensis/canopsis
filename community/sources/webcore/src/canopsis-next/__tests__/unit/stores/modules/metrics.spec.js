import { createPinia, setActivePinia } from 'pinia';

import { API_ROUTES } from '@/config';

import request from '@/services/request';

import { useMetricsStore } from '@/stores/modules/metrics';

vi.unmock('@/stores/modules/metrics');

describe('availability metrics store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clears stale results on failure and recovers after a successful search', async () => {
    const store = useMetricsStore();
    const response = {
      data: [{ entity: { _id: 'resource/component', infos: { environment: 'production' } } }],
      meta: { total_count: 1 },
    };
    const requestGet = vi.spyOn(request, 'get').mockResolvedValue(response);
    const widgetId = 'availability';

    await store.fetchAvailabilityList({ widgetId });
    await store.fetchAvailabilityList({ widgetId: 'other-widget' });

    expect(store.getAvailabilityListByWidgetId(widgetId)).toEqual([
      expect.objectContaining({
        entity: expect.objectContaining({
          infos: { environment: { name: 'environment', value: 'production' } },
        }),
      }),
    ]);
    expect(store.getAvailabilityMetaByWidgetId(widgetId)).toEqual(response.meta);

    const error = { search_pattern: 'Invalid search' };
    const params = { search_pattern: [[{ field: 'state', cond: { type: 'eq', value: 1 } }]] };

    requestGet.mockRejectedValueOnce(error);

    const failedSearch = store.fetchAvailabilityList({ widgetId, params });

    expect(store.getAvailabilityPendingByWidgetId(widgetId)).toBe(true);
    await expect(failedSearch).rejects.toEqual(error);

    expect(requestGet).toHaveBeenLastCalledWith(API_ROUTES.metrics.availability, { params });
    expect(store.getAvailabilityListByWidgetId(widgetId)).toEqual([]);
    expect(store.getAvailabilityMetaByWidgetId(widgetId)).toEqual({ total_count: 0 });
    expect(store.getAvailabilityPendingByWidgetId(widgetId)).toBe(false);
    expect(store.getAvailabilityListByWidgetId('other-widget')).toHaveLength(1);

    await store.fetchAvailabilityList({ widgetId });

    expect(store.getAvailabilityListByWidgetId(widgetId)).toHaveLength(1);
    expect(store.getAvailabilityMetaByWidgetId(widgetId)).toEqual(response.meta);
    expect(store.getAvailabilityPendingByWidgetId(widgetId)).toBe(false);
    expect(store.availabilityMetrics[widgetId].error).toBeNull();
  });
});
