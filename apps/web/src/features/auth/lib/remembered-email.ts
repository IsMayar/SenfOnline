let currentEmail = '';
export function rememberEmail(email: string) { currentEmail = email; }
export function rememberedEmail() { return currentEmail; }
