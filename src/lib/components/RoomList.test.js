import { test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import RoomList from './RoomList.svelte';

const rooms = [
  {
    eid: 1,
    name: 'Group Study 130S',
    grouping: 'Group Study Rooms',
    capacity: 6,
    bookUrl: 'https://libcal/1',
    ranges: [
      { start: '2026-07-09 09:00:00', end: '2026-07-09 12:00:00' },
      { start: '2026-07-09 14:00:00', end: '2026-07-09 15:00:00' },
    ],
  },
  {
    eid: 2,
    name: 'Silent 200',
    grouping: 'Individual Silent Study',
    capacity: null,
    bookUrl: 'https://libcal/2',
    ranges: [{ start: '2026-07-09 10:00:00', end: '2026-07-09 11:00:00' }],
  },
];

let writeText;

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('renders a row per room with name, sub, and a Book link', () => {
  render(RoomList, { rooms, date: '2026-07-09' });

  expect(screen.getByText('Group Study 130S')).toBeInTheDocument();
  expect(screen.getByText('Silent 200')).toBeInTheDocument();
  // The sub line shows the room's area/grouping.
  expect(screen.getByText('Individual Silent Study')).toBeInTheDocument();
  // Bookable room names link to their per-room availability page.
  expect(screen.getByRole('link', { name: 'Group Study 130S' })).toHaveAttribute(
    'href',
    '/rooms/group-study-130s'
  );
  expect(screen.getByRole('link', { name: 'Silent 200' })).toHaveAttribute(
    'href',
    '/rooms/silent-200'
  );

  const bookLinks = screen.getAllByRole('link', { name: /Book/ });
  expect(bookLinks).toHaveLength(2);
  expect(bookLinks[0]).toHaveAttribute('href', 'https://libcal/1?date=2026-07-09');
});

test('each free-range pill is a LibCal link positioned at that range start', () => {
  render(RoomList, { rooms: [rooms[0]], date: '2026-07-09' });

  // rooms[0] has a 09:00 range and a 14:00 range; each pill deep-links to its start.
  const nine = screen.getByRole('link', { name: /9:00/ });
  expect(nine).toHaveAttribute('href', 'https://libcal/1?date=2026-07-09%2009%3A00%3A00');

  const two = screen.getByRole('link', { name: /^2:00/ });
  expect(two).toHaveAttribute('href', 'https://libcal/1?date=2026-07-09%2014%3A00%3A00');
});

test('window-active mode shows a match pill plus the open-range context', () => {
  render(RoomList, {
    rooms: [rooms[0]],
    windowActive: true,
    win: { from: '2026-07-09 10:00:00', to: '2026-07-09 11:00:00' },
    date: '2026-07-09',
  });

  expect(screen.getByText(/✓/)).toBeInTheDocument();
  expect(screen.getByText(/^\s*open /)).toBeInTheDocument();
  // Book link drops the user at the window start, not just the date
  expect(screen.getByRole('link', { name: /Book/ })).toHaveAttribute(
    'href',
    expect.stringContaining('10%3A00%3A00')
  );
});

test('window-active mode spells out the end time to counter LibCal\'s 1h default', () => {
  render(RoomList, {
    rooms: [rooms[0]],
    windowActive: true,
    win: { from: '2026-07-09 10:00:00', to: '2026-07-09 11:00:00' },
    date: '2026-07-09',
  });

  const hint = screen.getByTestId('book-hint');
  expect(hint).toHaveTextContent('11:00'); // the end time the user must set on LibCal
  expect(hint).toHaveTextContent(/default/i);
});

test('open-ended window reserves hint space but keeps it invisible', () => {
  render(RoomList, {
    rooms: [rooms[0]],
    windowActive: true,
    win: { from: '2026-07-09 10:00:00', to: null },
    date: '2026-07-09',
  });

  // Element is in DOM so layout space is reserved, but text is hidden.
  const hint = screen.getByTestId('book-hint');
  expect(hint).toBeInTheDocument();
  expect(hint).toHaveStyle('visibility: hidden');
});

test('shows the empty message with the error class when there are no rooms', () => {
  render(RoomList, { rooms: [], emptyMessage: 'End time must be after start time.', error: true });

  const status = screen.getByTestId('status');
  expect(status).toHaveTextContent('End time must be after start time.');
  expect(status).toHaveClass('error');
});

test('share copies the LibCal room link for the selected date', async () => {
  render(RoomList, { rooms: [rooms[0]], date: '2026-07-09' });

  await fireEvent.click(screen.getByRole('button', { name: /copy link to group study 130s/i }));

  expect(writeText).toHaveBeenCalledWith('https://libcal/1?date=2026-07-09');
});

test('renders a favorite toggle per room reflecting the favorited state', () => {
  render(RoomList, { rooms, date: '2026-07-09', favorites: ['1'] });

  const favA = screen.getByRole('button', { name: /remove group study 130s from favorites/i });
  expect(favA).toHaveAttribute('aria-pressed', 'true');

  const favB = screen.getByRole('button', { name: /add silent 200 to favorites/i });
  expect(favB).toHaveAttribute('aria-pressed', 'false');
});

test('clicking the favorite toggle emits the room to onToggleFavorite', async () => {
  const onToggleFavorite = vi.fn();
  render(RoomList, { rooms: [rooms[0]], date: '2026-07-09', favorites: [], onToggleFavorite });

  await fireEvent.click(screen.getByRole('button', { name: /add group study 130s to favorites/i }));

  expect(onToggleFavorite).toHaveBeenCalledWith(rooms[0]);
});

const classroom = {
  name: 'Ryder Hall 126',
  grouping: 'Ryder Hall',
  capacity: null,
  bookUrl: null,
  ranges: [{ start: '2026-07-17 07:00:00', end: '2026-07-17 17:50:00' }],
};

test('a bookUrl-less room (classroom) renders plain range pills and no book/share actions', () => {
  render(RoomList, { rooms: [classroom], date: '2026-07-17' });

  expect(screen.getByText('Ryder Hall 126')).toBeInTheDocument();
  // The range renders as inert text, not a link.
  expect(screen.getByText(/7:00/)).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Book/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /copy link/i })).not.toBeInTheDocument();
});

test('a bookUrl-less room still shows the favorite toggle and window match pill', () => {
  render(RoomList, {
    rooms: [classroom],
    windowActive: true,
    win: { from: '2026-07-17 10:00:00', to: '2026-07-17 12:00:00' },
    date: '2026-07-17',
    favorites: [],
    onToggleFavorite: vi.fn(),
  });

  expect(screen.getByRole('button', { name: /add ryder hall 126 to favorites/i })).toBeInTheDocument();
  expect(screen.getByText(/✓/)).toBeInTheDocument();
  // No LibCal booking hint for classrooms.
  expect(screen.queryByTestId('book-hint')).not.toBeInTheDocument();
});
