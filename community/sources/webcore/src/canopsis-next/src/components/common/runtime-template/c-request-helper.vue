<template>
  <c-runtime-template :template="template" />
</template>

<script>
import axios from 'axios';
import { get, unescape } from 'lodash';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

import { RESPONSE_STATUSES } from '@/constants';

import { useHandlebarsRequestStore } from '@/stores/modules/handlebars-request';

import { sanitizeVueTemplate } from '@/helpers/html';

import { useI18n } from '@/hooks/i18n';
import { usePeriodicRefreshChild } from '@/hooks/periodic-refresh';
import { usePendingHandler } from '@/hooks/query/pending';

export default {
  props: {
    helperId: {
      type: String,
      required: true,
    },
  },
  setup(props) {
    let cancelTokenSource = null;
    let unmounted = false;

    const { t } = useI18n();
    const requestStore = useHandlebarsRequestStore();
    const template = ref('');
    const helperData = computed(() => window._handlebarsRequestHelper?.[props.helperId]);

    const { pending, handler: sendRequest } = usePendingHandler(async (force = false) => {
      let requestCancelTokenSource = null;

      if (unmounted || !helperData.value) {
        return;
      }

      /**
       * Cancel previous request if exists
       */
      if (cancelTokenSource) {
        cancelTokenSource.cancel('Request cancelled due to new request');
        cancelTokenSource = null;
      }

      try {
        const {
          fn,
          hash: {
            method = 'get',
            url,
            headers,
            path,
            data,
            variable,
            username,
            password,
          },
        } = helperData.value.options;

        const axiosOptions = {
          method,
          url: unescape(url),
        };

        // Shared GETs must survive component remounts and other consumers' cancellation.
        if (method.toLowerCase() !== 'get') {
          requestCancelTokenSource = axios.CancelToken.source();
          cancelTokenSource = requestCancelTokenSource;
          axiosOptions.cancelToken = requestCancelTokenSource.token;
        }

        if (headers) {
          axiosOptions.headers = JSON.parse(headers);
        }

        if (username || password) {
          axiosOptions.auth = { username, password };
        }

        if (data) {
          axiosOptions.data = JSON.parse(data);
        }

        const responseData = await requestStore.fetchResponse(axiosOptions, { force });

        if (unmounted) {
          return;
        }

        const value = path ? get(responseData, path) : responseData;
        const context = variable ? { [variable]: value } : value;

        const html = await fn(context);

        if (unmounted) {
          return;
        }

        /**
         * We need to use `all-inherit` class here because we may have multiple root elements in the response html
         */
        template.value = sanitizeVueTemplate(`<div class="all-inherit">${html}</div>`);
      } catch (err) {
        /**
         * Ignore cancelled requests
         */
        if (unmounted || axios.isCancel(err)) {
          return;
        }

        console.error(err);

        const { status } = err.response || {};

        switch (status) {
          case RESPONSE_STATUSES.unauthorized:
            template.value = `<div class="all-inherit">${t('handlebars.requestHelper.errors.unauthorized')}</div>`;
            break;
          case RESPONSE_STATUSES.timeout:
            template.value = `<div class="all-inherit">${t('handlebars.requestHelper.errors.timeout')}</div>`;
            break;
          default:
            template.value = `<div class="all-inherit">${t('handlebars.requestHelper.errors.other')}</div>`;
        }
      } finally {
        if (cancelTokenSource === requestCancelTokenSource) {
          cancelTokenSource = null;
        }
      }
    });

    usePeriodicRefreshChild({ handler: () => sendRequest(true) });

    onMounted(() => sendRequest());

    onBeforeUnmount(() => {
      unmounted = true;

      /**
       * Cancel ongoing request if exists
       */
      if (cancelTokenSource) {
        cancelTokenSource.cancel('Component unmounted');
        cancelTokenSource = null;
      }

      delete window._handlebarsRequestHelper?.[props.helperId];
    });

    return {
      pending,
      template,
    };
  },
};
</script>
