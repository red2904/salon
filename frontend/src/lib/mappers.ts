export const toBackendRole = (role: 'admin' | 'master' | 'client') => role.toUpperCase() as 'ADMIN' | 'MASTER' | 'CLIENT';
export const toFrontendRole = (role: string) => role.toLowerCase();
export const toFrontendStatus = (status: string) => status.toLowerCase();
