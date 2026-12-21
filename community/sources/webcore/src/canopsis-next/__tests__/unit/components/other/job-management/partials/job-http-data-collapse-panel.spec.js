import { generateShallowRenderer } from '@unit/utils/vue';

import JobHttpDataCollapsePanel from '@/components/other/job-management/partials/job-http-data-collapse-panel.vue';

describe('job-http-data-collapse-panel', () => {
  const factory = generateShallowRenderer(JobHttpDataCollapsePanel, {
    stubs: {
      'c-collapse-panel': true,
      'c-information-block-row': true,
      'c-json-treeview': true,
      'c-object-treeview': {
        name: 'HttpBodyTree',
        props: ['rootName', 'value'],
        template: '<div><slot name="append" :item="{ path: rootName }" /></div>',
      },
      'c-copy-btn': {
        name: 'CopyBodyButton',
        props: ['value'],
        template: '<button />',
      },
    },
  });

  it('uses masked JSON for the tree and clipboard', () => {
    const wrapper = factory({
      props: {
        titlePrefix: 'Request',
        tree: true,
        copyable: true,
        raw: 'POST /login HTTP/1.1\r\nContent-Type: application/json\r\n\r\n'
          + '{"access_token":"secret-token","username":"user"}',
      },
    });

    expect(wrapper.findComponent({ name: 'HttpBodyTree' }).props('value')).toEqual({
      access_token: '********',
      username: 'user',
    });
    expect(wrapper.findComponent({ name: 'CopyBodyButton' }).props('value'))
      .toBe('{"access_token":"********","username":"user"}');
    expect(wrapper.html()).not.toContain('secret-token');
  });

  it('masks form-encoded refresh tokens in the rendered request', () => {
    const wrapper = factory({
      props: {
        raw: 'POST /api/o/token/ HTTP/1.1\r\nContent-Type: application/x-www-form-urlencoded\r\n\r\n'
          + 'grant_type=refresh_token&refresh_token=secret-token',
      },
    });

    expect(wrapper.text()).toContain('grant_type=refresh_token&refresh_token=********');
    expect(wrapper.html()).not.toContain('secret-token');
  });

  it('does not show raw headers or credentials when parsing fails', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const wrapper = factory({
      props: {
        raw: 'POST /login HTTP/1.1\r\nAuthorization: secret-header\r\nTransfer-Encoding: chunked\r\n\r\n'
          + '50\r\nrefresh_token=secret-token',
      },
    });

    expect(wrapper.vm.parsedRaw.startLine).toBe('POST /login HTTP/1.1');
    expect(wrapper.html()).not.toContain('secret-header');
    expect(wrapper.html()).not.toContain('secret-token');
    consoleError.mockRestore();
  });
});
