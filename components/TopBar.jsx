'use client';

import { Mark, Wordmark } from './Brand';
import ThemeToggle from './ThemeToggle';
import { Tooltip } from './ui/tooltip';

export default function TopBar({ coverage }) {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
        <Mark />
        <Wordmark />

        <div className="ml-auto flex items-center gap-3">
          <p className="hidden text-[12px] text-muted sm:block">
            <span className="font-mono tnum">{coverage.kept}</span> of{' '}
            <span className="font-mono tnum">{coverage.received}</span> records in use
            {coverage.quarantined ? (
              <>
                {', '}
                <Tooltip
                  label="A record whose service name does not match any day it could belong to. It is described in full at the foot of the page."
                  side="bottom"
                >
                  <button
                    type="button"
                    className="text-warn underline decoration-dotted underline-offset-2"
                  >
                    <span className="font-mono tnum">{coverage.quarantined}</span> held back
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
