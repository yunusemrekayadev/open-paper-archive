import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { demoGateway, demoPapers } from '../src/data/search';
import { storage } from '../src/data/storage';
import { createArchive } from '../src/state/archive';
import { ArchiveProvider } from '../src/presentation/runtime';
import { PaperCard } from '../src/presentation/components';

test('shows accessible save state and opens article details', async () => {
  const store=createArchive(demoGateway(),storage('widget'));
  const paper=demoPapers[0];
  const open=jest.fn();
  await render(<ArchiveProvider store={store}><PaperCard paper={paper} open={open} /></ArchiveProvider>);
  await waitFor(() => expect(store.getState().started).toBe(true));
  await fireEvent.press(screen.getByLabelText('Save to reading list'));
  expect(screen.getByLabelText('Remove from reading list')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('paper-'+paper.id));
  expect(open).toHaveBeenCalledWith(paper.id);
});
