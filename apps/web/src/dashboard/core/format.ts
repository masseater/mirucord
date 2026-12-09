/** @hime5 web.shared.dashboard.model.format.locale */
const LOCALE = "ja-JP";

/** @hime5 web.shared.dashboard.model.format.date-format */
export const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

/** @hime5 web.shared.dashboard.model.format.count-format */
export const countFormat = new Intl.NumberFormat(LOCALE);
