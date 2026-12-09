import {
  formToRemediationConfiguration,
  remediationConfigurationToForm,
} from '@/helpers/entities/remediation/configuration/form';

describe('helpers/entities/remediation/configuration/form', () => {
  it('trims credentials before saving and preserves internal spaces', () => {
    const form = {
      ...remediationConfigurationToForm({ type: 'awx', client_id: 'client-id' }),
      auth_token: ' \t auth token \n ',
      auth_refresh_token: '\n refresh token \t',
      client_id: ' \t client id \n ',
      client_secret: '  client secret  ',
    };

    expect(formToRemediationConfiguration(form)).toMatchObject({
      auth_token: 'auth token',
      auth_refresh_token: 'refresh token',
      client_secret: 'client secret',
      client_id: 'client id',
    });
    expect(form.auth_token).toBe(' \t auth token \n ');
  });

  it.each(['', ' \t\n '])('omits unchanged or whitespace-only credentials: %j', (value) => {
    const form = {
      ...remediationConfigurationToForm({ type: 'awx', client_id: 'client-id' }),
      auth_token: value,
      auth_refresh_token: value,
      client_secret: value,
    };
    const result = formToRemediationConfiguration(form);

    expect(result).not.toHaveProperty('auth_token');
    expect(result).not.toHaveProperty('auth_refresh_token');
    expect(result).not.toHaveProperty('client_secret');
    expect(result.client_id).toBe('client-id');
  });

  it('still clears refresh credentials when refresh authentication is disabled', () => {
    const form = {
      ...remediationConfigurationToForm({ type: 'awx', client_id: 'client-id' }),
      enable_refresh_token: false,
      auth_refresh_token: 'new-token',
      client_secret: 'new-secret',
    };

    expect(formToRemediationConfiguration(form)).toMatchObject({
      client_id: '',
      auth_refresh_token: '',
      client_secret: '',
    });
  });

  it('trims authorization tokens for configurations without refresh authentication', () => {
    const form = {
      ...remediationConfigurationToForm({ type: 'jenkins' }),
      auth_token: '  token \n',
    };
    const result = formToRemediationConfiguration(form);

    expect(result.auth_token).toBe('token');
    expect(result).not.toHaveProperty('client_secret');
  });
});
