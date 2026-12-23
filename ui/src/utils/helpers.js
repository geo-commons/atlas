export function isMobile() {
  return window.innerWidth <= 576;
}

// iPadOS can identify itself as a Mac when requesting desktop sites.
const userAgent = navigator.userAgent;
export const isPhoneOrTablet = () =>
  /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(userAgent) ||
  (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1);
