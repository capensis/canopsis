import { AVAILABILITY_GROUPED_ADVANCED_SEARCH_FIELDS } from '@/constants';

import { useEntityInfoPropertyFetching } from '@/hooks/store/modules/entity-info-property';

import { useEntityAdvancedSearchAttributes } from './attributes-map-entity';

export const useAvailabilityAdvancedSearchAttributes = () => {
  useEntityInfoPropertyFetching();

  return useEntityAdvancedSearchAttributes({
    groups: AVAILABILITY_GROUPED_ADVANCED_SEARCH_FIELDS,
    withPbehavior: false,
  });
};
