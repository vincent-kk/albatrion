import { render } from '@testing-library/react';
import { useContext } from 'react';
import { expect, it } from 'vitest';

import { WorkspaceContext } from '../components/WorkspaceContext';
import { WorkspaceContextProvider } from '../components/WorkspaceContextProvider';
import { AttachedFilesStore } from '../utils/AttachedFilesStore';

it('retains equal committed context and publishes a changed reference', () => {
  let observed: object | undefined;
  function Consumer() {
    observed = useContext(WorkspaceContext).context;
    return null;
  }

  const attachedFilesMap = new AttachedFilesStore();
  const inputPositions: WorkspaceContext['inputPositions'] = new Map();
  const withContext = (context: { locale: string }) => (
    <WorkspaceContextProvider
      context={context}
      attachedFilesMap={attachedFilesMap}
      inputPositions={inputPositions}
      externalContext={undefined}
    >
      <Consumer />
    </WorkspaceContextProvider>
  );

  const view = render(withContext({ locale: 'en' }));
  const first = observed;
  expect(first).toEqual({ locale: 'en' });

  view.rerender(withContext({ locale: 'en' }));
  expect(observed).toBe(first);

  const changed = { locale: 'ko' };
  view.rerender(withContext(changed));
  expect(observed).not.toBe(first);
  expect(observed).toEqual(changed);
});
