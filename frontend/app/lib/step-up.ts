// A short-lived proof that the person just typed a fresh authenticator code. It is kept in memory only (never stored), so a
// page reload asks for the code again. The server accepts it for 10 minutes (see backend two-factor step-up).
let token = "";
let expires = 0;

export const stepUpValid = () => !!token && Date.now() < expires;
export const setStepUp = (t: string, minutes: number) => { token = t; expires = Date.now() + Math.max(1, minutes - 0.5) * 60000; };
export const clearStepUp = () => { token = ""; expires = 0; };
export const stepUpHeaders = () => ({ "x-step-up": token });
