import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { DToastProvider } from '@digvation/ui';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { getAppVersion } from '../version/app-version';
import { OperationalProfileDialog } from './operational-profile-dialog';

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'staging' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

afterEach(cleanup);

describe('OperationalProfileDialog', () => {
  it('shows the application version', () => {
    render(
      <DeploymentBootstrapProvider config={bootstrap}>
        <DToastProvider>
          <OperationalProfileDialog
            open
            onClose={() => undefined}
            apiBaseUrl=""
            getAccessToken={() => new Promise(() => undefined)}
          />
        </DToastProvider>
      </DeploymentBootstrapProvider>,
    );
    expect(document.body.textContent).toContain(`Versi ${getAppVersion().version}`);
  });
});
