export type SignInProvider = 'google' | 'development';

/**
 * Who signs in on a page served over `protocol`. Only a page of development does without `https`,
 * and there the API answers with its fake sign-in unless told otherwise
 * (specs/005-authentication/research.md §3).
 */
export function signInProviderOver(protocol: string): SignInProvider {
  return protocol === 'https:' ? 'google' : 'development';
}
