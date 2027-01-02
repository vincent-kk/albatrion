import { render } from '@testing-library/react';
import { useContext } from 'react';
import { expect, it } from 'vitest';

import { ExternalFormContext } from '../components/ExternalFormContext';
import { ExternalFormContextProvider } from '../components/ExternalFormContextProvider';

it('retains equal committed context and publishes a changed reference', () => {
  let observed: object | undefined;
  function Consumer() {
    observed = useContext(ExternalFormContext).context;
    return null;
  }

  const withContext = (context: { locale: string }) => (
    <ExternalFormContextProvider context={context}>
      <Consumer />
    </ExternalFormContextProvider>
  );

  const view = render(withContext({ locale: 'en' }));
  const first = observed;
  expect(first).toEqual({ locale: 'en' });

  view.rerender(withContext({ locale: 'en' }));
  expect(observed).toBe(first);

  const changed = { locale: 'ko' };
  view.rerender(withContext(changed));
  expect(observed).toBe(changed);
});
