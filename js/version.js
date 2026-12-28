// version.js — single source of truth for the visible app version.
// Keep in sync with VERSION in sw.js ('aldulab-v14') on every release:
// bump both together so the label دكتور سعيد sees always matches the
// service-worker cache that is actually serving him.
export const APP_VERSION = '14';
export const APP_VERSION_LABEL = `الإصدار ${APP_VERSION}`;
