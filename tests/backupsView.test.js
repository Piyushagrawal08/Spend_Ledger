import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Backups from '@/components/views/Backups';
import { ToastProvider } from '@/components/ui/Toast';
import { buildDemoLedger, buildDemoSnapshots } from '@/lib/demoData';

// The Backups screen is shown to everyone who signs up, so it must speak to
// them — not to the developer. Instructions like `npm run backup` belong in
// backups/README.md; on this screen they are a command nobody using the app
// can run. Same one-shot render as tests/lendingView.test.js.

const TODAY = '2026-09-15';

function render(store) {
  return renderToStaticMarkup(
    React.createElement(ToastProvider, null, React.createElement(Backups, { store, goTo: () => {} }))
  );
}

/** A store-shaped object: only the fields this view is entitled to read. */
function storeFrom(ledger, today) {
  return {
    transactions: ledger.transactions,
    snapshots: buildDemoSnapshots(ledger, today).map(({ payload, ...meta }) => meta),
    createSnapshot: async () => ({ txCount: 0 }),
    getSnapshot: async () => null,
    deleteSnapshot: async () => {},
  };
}

describe('the Backups screen speaks to the person using the app', () => {
  const html = render(storeFrom(buildDemoLedger(TODAY), TODAY));

  it('points people at the downloads they can actually use', () => {
    expect(html).toContain('Keep a copy on your device');
    expect(html).toContain('Settings → Export');
    expect(html).toContain('Go to Export');
  });

  it('shows no developer instructions', () => {
    for (const devOnly of ['npm run backup', 'backups/README', 'project folder', 'gitignored', 'public repository']) {
      expect(html).not.toContain(devOnly);
    }
  });

  it('labels a backup made by the script in plain words', () => {
    expect(html).toContain('from computer');
    expect(html).not.toMatch(/>\s*cli\s*</);
  });
});
