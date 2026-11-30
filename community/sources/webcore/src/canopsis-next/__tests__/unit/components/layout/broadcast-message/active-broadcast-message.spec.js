import { flushPromises, shallowMount } from '@vue/test-utils';
import { ref } from 'vue';

import { useSocketRoom } from '@/hooks/socket';
import { useBroadcastMessages } from '@/hooks/store/modules/broadcast-message';

import ActiveBroadcastMessage from '@/components/layout/broadcast-message/active-broadcast-message.vue';
import BroadcastMessage from '@/components/other/broadcast-message/partials/broadcast-message.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'login', params: {} }),
}));
vi.mock('@/hooks/auth', () => ({
  useAuth: () => ({ isLoggedIn: ref(false) }),
}));
vi.mock('@/hooks/socket', () => ({ useSocketRoom: vi.fn() }));
vi.mock('@/hooks/store/modules/broadcast-message', () => ({ useBroadcastMessages: vi.fn() }));
vi.mock('@/hooks/store/modules/info', () => ({
  useInfo: () => ({ maintenance: ref(false) }),
}));
vi.mock('@/hooks/store/modules/view', () => ({
  useView: () => ({ getViewById: () => undefined }),
}));

describe('active-broadcast-message', () => {
  it('orders fetched messages and socket updates by priority then newest start date', async () => {
    const messages = [
      { _id: 'older', priority: 1, start: 100, message: 'Older', views: ['login'] },
      { _id: 'lower-priority', priority: 2, start: 300, message: 'Lower priority', views: ['login'] },
      { _id: 'newer', priority: 1, start: 200, message: 'Newer', views: ['login'] },
      { _id: 'other-page', priority: 1, start: 400, message: 'Other page', views: ['profile'] },
    ];
    useBroadcastMessages.mockReturnValue({
      fetchActiveBroadcastMessagesListWithoutStore: vi.fn().mockResolvedValue(messages),
    });
    const wrapper = shallowMount(ActiveBroadcastMessage);
    const renderedMessages = () => wrapper.findAllComponents(BroadcastMessage)
      .map(component => component.props('message'));

    await flushPromises();

    expect(renderedMessages()).toEqual(['Newer', 'Older', 'Lower priority']);
    expect(messages[0]._id).toBe('older');

    const { listener } = useSocketRoom.mock.calls.at(-1)[0];
    listener([
      ...messages,
      { _id: 'newest', priority: 1, start: 500, message: 'Newest', views: ['login'] },
    ]);
    await flushPromises();

    expect(renderedMessages()).toEqual(['Newest', 'Newer', 'Older', 'Lower priority']);
    wrapper.unmount();
  });
});
