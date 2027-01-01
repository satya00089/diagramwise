import {
  getSafeAnalyticsLocation,
  getSafeAnalyticsUrl,
  isSensitiveAuthRoute,
} from "./utils/analyticsLocation";

type ClarityStub = ((...args: unknown[]) => void) & { q?: IArguments[] };

declare global {
  interface Window {
    dataLayer?: IArguments[];
    gtag?: (...args: unknown[]) => void;
    clarity?: ClarityStub;
    __diagramwiseSensitiveAuthPage?: boolean;
  }
}

const hasSensitiveAuthReferrer = (
  referrer: string,
  origin: string,
): boolean => {
  if (!referrer) return false;
  try {
    const url = new URL(referrer);
    return url.origin === origin && isSensitiveAuthRoute(url.pathname);
  } catch {
    return false;
  }
};

const isAuthTelemetryContext = (targetWindow: Window): boolean =>
  Boolean(targetWindow.__diagramwiseSensitiveAuthPage) ||
  isSensitiveAuthRoute(targetWindow.location.pathname);

const createClarityStub = (): ClarityStub => {
  const clarity = function () {
    clarity.q = clarity.q || [];
    // Clarity queues the vendor-compatible arguments object.
    // eslint-disable-next-line prefer-rest-params
    clarity.q.push(arguments);
  } as ClarityStub;
  return clarity;
};

export const initializeAnalytics = (
  targetWindow: Window,
  targetDocument: Document,
): void => {
  targetWindow.dataLayer = targetWindow.dataLayer || [];
  // Google Tag's queue consumes the vendor-compatible arguments object.
  targetWindow.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    targetWindow.dataLayer?.push(arguments);
  };
  targetWindow.gtag("js", new Date());

  const sensitiveAuthContext =
    isSensitiveAuthRoute(targetWindow.location.pathname) ||
    hasSensitiveAuthReferrer(
      targetDocument.referrer,
      targetWindow.location.origin,
    );
  targetWindow.__diagramwiseSensitiveAuthPage = sensitiveAuthContext;

  if (!sensitiveAuthContext) {
    const { pageUrl, route } = getSafeAnalyticsLocation(targetWindow.location);
    targetWindow.gtag("config", "G-GCKXSRDHMN", {
      page_location: pageUrl,
      page_path: route,
      page_referrer: targetDocument.referrer
        ? getSafeAnalyticsUrl(targetDocument.referrer)
        : "",
    });
  }

  targetWindow.addEventListener("load", () => {
    if (isAuthTelemetryContext(targetWindow)) return;

    let loaded = false;
    const engagementEvents = ["pointerdown", "keydown", "scroll"] as const;
    const removeEngagementListeners = () => {
      engagementEvents.forEach((eventName) =>
        targetWindow.removeEventListener(eventName, loadGoogleAnalytics),
      );
    };
    const loadGoogleAnalytics = () => {
      if (loaded) return;
      loaded = true;
      targetWindow.clearTimeout(fallbackId);
      removeEngagementListeners();
      if (isAuthTelemetryContext(targetWindow)) return;

      const script = targetDocument.createElement("script");
      script.async = true;
      script.src = "https://www.googletagmanager.com/gtag/js?id=G-GCKXSRDHMN";
      targetDocument.head.appendChild(script);
    };

    engagementEvents.forEach((eventName) =>
      targetWindow.addEventListener(eventName, loadGoogleAnalytics, {
        once: true,
        passive: true,
      }),
    );
    const fallbackId = targetWindow.setTimeout(loadGoogleAnalytics, 15_000);
  });

  if (
    targetWindow.location.hostname !== "diagramwise.com" ||
    sensitiveAuthContext
  ) {
    return;
  }

  targetWindow.clarity = targetWindow.clarity || createClarityStub();
  const script = targetDocument.createElement("script");
  script.async = true;
  script.src = "https://www.clarity.ms/tag/yjtbvqfw61";
  const firstScript = targetDocument.getElementsByTagName("script")[0];
  if (firstScript?.parentNode) {
    firstScript.parentNode.insertBefore(script, firstScript);
  }
};
