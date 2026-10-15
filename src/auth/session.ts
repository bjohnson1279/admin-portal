export const sessionEvent = 'crm-session-changed';
export const accessToken = () => sessionStorage.getItem('crm_access_token');
export function setSession(token?: string) {
  if (token) sessionStorage.setItem('crm_access_token', token);
  else sessionStorage.removeItem('crm_access_token');
  localStorage.removeItem('token');
  window.dispatchEvent(new Event(sessionEvent));
}
