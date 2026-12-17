/** two-factor codes: one implementation, shared with the platform (which checks them for accounts) */
export { checkCode, newSecret, otpauth } from '../../../packages/platform/src/totp.js';
