'use client';

import { Mark, Wordmark } from './Brand';
import ThemeToggle from './ThemeToggle';
import { Tooltip } from './ui/tooltip';

export default function TopBar({ coverage }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-5 sm:px-8">
        <Mark />
        <Wordmark />

        <div className="ml-auto flex items-center gap-4">
          <p className="hidden text-[12.5px] text-muted sm:block">
            <span className="tnum text-ink">{coverage.kept}</span> of{' '}
            <span className="tnum">{coverage.received}</span> records in use
            {coverage.quarantined ? (
              <>
                {', '}
                <Tooltip
                  label="A record whose service name matches no day it could belong to. It is described in full at the foot of the page."
                  side="bottom"
                >
                  <button type="button" className="text-warn underline decoration-dotted underline-offset-4">
                    <span className="tnum">{coverage.quarantined}</span> held back
                  </button>
                </Tooltip>
              </>
            ) : null}
          </p>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
