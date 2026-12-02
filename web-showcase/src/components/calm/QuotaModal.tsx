"use client";

import { RELEASES_URL } from "@/lib/site";
import { closeQuotaModal, useQuotaModal, WEB_LIMIT } from "@/services/rateLimitGuard";
import { CIcon } from "./icons";
import { Sheet } from "./Chrome";

const dim = "text-[rgb(var(--ink-rgb)/var(--ink-3-a))]";

/** Shown instead of a 3rd unauthenticated web request. Two ways forward: install the Android app, or enter an Apex API key. */
export function QuotaModal({ onKey }: { onKey: () => void }) {
  const open = useQuotaModal();
  return (
    <Sheet open={open} onClose={closeQuotaModal} title="Web demo limit reached">
      <div className="px-2 pb-2 pt-1" data-testid="quota-modal">
        <p className={`text-[14px] leading-relaxed ${dim}`}>
          You have used your {WEB_LIMIT} complimentary cloud requests on the website. Apex LLM runs unlimited and fully offline on your phone, or you can continue here with your own Apex API key.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <a href={`${RELEASES_URL}/latest`} target="_blank" rel="noopener noreferrer" className="calm-btn !h-12 w-full" data-primary="true" data-testid="quota-download">
            <CIcon name="download" size={16} /> Download the Android APK
          </a>
          <button type="button" className="calm-btn !h-12 w-full" data-testid="quota-key" onClick={() => { closeQuotaModal(); onKey(); }}>
            <CIcon name="key" size={16} /> Enter an Apex API key
          </button>
        </div>
        <p className={`mt-3 text-[12.5px] leading-snug ${dim}`}>On-device models always stay free in the browser too. Pick one under On-Device in the model picker.</p>
      </div>
    </Sheet>
  );
}
