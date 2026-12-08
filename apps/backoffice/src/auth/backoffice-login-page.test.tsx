import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BackofficeLocalizationProvider } from '../app/localization/backoffice-localization-base';
import { BackofficeLoginPage } from './backoffice-login-page';

const login = vi.fn();

vi.mock('./backoffice-auth-context', () => ({
  useBackofficeAuth: () => ({ status: 'unauthenticated', login, refreshSessionContext: vi.fn() }),
}));

beforeEach(() => {
  login.mockReset();
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'staging' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

function renderLogin() {
  return render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <BackofficeLocalizationProvider>
        <MemoryRouter initialEntries={['/login']}>
          <BackofficeLoginPage />
        </MemoryRouter>
      </BackofficeLocalizationProvider>
    </DeploymentBootstrapProvider>,
  );
}

async function signIn(container: HTMLElement, identifier: string) {
  fireEvent.change(screen.getByLabelText('Nama pengguna, email, atau nomor HP'), {
    target: { value: identifier },
  });
  fireEvent.change(container.querySelector('#backoffice-password')!, {
    target: { value: 'secret' },
  });
  await act(async () => {
    fireEvent.submit(container.querySelector('form')!);
  });
}

describe('BackofficeLoginPage sign-in identifier', () => {
  it('labels the identifier as username, email, or phone without email-only input', () => {
    renderLogin();
    const input = screen.getByLabelText('Nama pengguna, email, atau nomor HP');

    expect(input.getAttribute('type')).not.toBe('email');
    expect(input.getAttribute('autocomplete')).toBe('username');
    expect(input.getAttribute('autocapitalize')).toBe('none');
  });

  it.each(['dicky', '+6281234567890', 'name@domain.id'])(
    'sends the trimmed identifier %s',
    async (identifier) => {
      login.mockResolvedValue(undefined);
      const { container } = renderLogin();

      await signIn(container, `  ${identifier}  `);

      expect(login).toHaveBeenCalledWith({ identifier, password: 'secret' });
    },
  );

  it('shows the sign-in failure copy', async () => {
    login.mockRejectedValue({ status: 401, code: 'INVALID_CREDENTIALS' });
    const { container } = renderLogin();

    await signIn(container, 'dicky');

    expect(container.textContent).toContain(
      'Belum berhasil masuk. Periksa kembali data masuk dan kata sandi Anda.',
    );
  });
});
