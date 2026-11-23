import { generateShallowRenderer } from '@unit/utils/vue';

import {
  formToRemediationConfiguration,
  remediationConfigurationToForm,
} from '@/helpers/entities/remediation/configuration/form';

import CPasswordField from '@/components/forms/fields/c-password-field.vue';
import RemediationConfigurationForm from '@/components/other/remediation/configurations/form/remediation-configuration-form.vue';

describe('remediation-configuration-form', () => {
  const factory = generateShallowRenderer(RemediationConfigurationForm, {
    stubs: {
      'c-name-field': true,
      'c-form-block': true,
      'c-form-block-row': true,
      'c-password-field': { ...CPasswordField, name: 'CPasswordField' },
      ExpandTransition: { template: '<div><slot /></div>' },
    },
  });

  it('shows replacement buttons for saved credentials and lets users cancel a replacement', async () => {
    const form = remediationConfigurationToForm({ type: 'awx', client_id: 'existing-client' });
    const wrapper = factory({ props: { form, isNew: false } });
    const fields = wrapper.findAllComponents({ name: 'CPasswordField' });

    expect(fields).toHaveLength(3);

    for (const field of fields) {
      expect(field.find('input').exists()).toBe(false);
      expect(field.findComponent({ name: 'v-btn' }).exists()).toBe(true);
    }

    const refreshTokenField = fields[1];

    await refreshTokenField.findComponent({ name: 'v-btn' }).trigger('click');
    expect(refreshTokenField.find('input').attributes('append-inner-icon')).toBe('visibility_off');

    await refreshTokenField.find('input').setValue('replacement-token');
    expect(formToRemediationConfiguration(globalThis.__TEST_FORM__.values.value).auth_refresh_token)
      .toBe('replacement-token');

    await refreshTokenField.findComponent({ name: 'v-btn' }).trigger('click');
    expect(refreshTokenField.find('input').exists()).toBe(false);
    expect(formToRemediationConfiguration(globalThis.__TEST_FORM__.values.value))
      .not.toHaveProperty('auth_refresh_token');
  });

  it.each([
    ['new', true, ''],
    ['duplicated', true, 'existing-client'],
    ['newly enabled refresh', false, ''],
  ])('shows editable required refresh credentials for %s configurations', (label, isNew, clientId) => {
    const form = {
      ...remediationConfigurationToForm({ type: 'awx', client_id: clientId }),
      enable_refresh_token: true,
    };
    const wrapper = factory({ props: { form, isNew } });
    const fields = wrapper.findAllComponents({ name: 'CPasswordField' });

    expect(fields).toHaveLength(3);

    for (const field of fields.slice(1)) {
      expect(field.find('input').exists()).toBe(true);
      expect(field.props('required')).toBe(true);
      expect(field.find('input').attributes('append-inner-icon')).toBe('visibility_off');
    }
  });
});
