/** The Cloud Run service behind the address. */
export interface ApiService {
  readonly name: string;
  readonly region: string;
}

type Matching = { readonly glob: string } | { readonly regex: string };

/** What a version says of its paths, in the words of the Hosting API (`ServingConfig`). */
export interface SiteConfiguration {
  readonly headers: readonly (Matching & { readonly headers: Readonly<Record<string, string>> })[];
  readonly rewrites: readonly {
    readonly glob: string;
    readonly run: { readonly serviceId: string; readonly region: string };
  }[];
}

/**
 * How the site answers (ADR 0016): the files of the front, and `/api/**` relayed to the API, which
 * says itself what may be kept of its answers.
 */
export function siteConfiguration(api: ApiService): SiteConfiguration {
  return {
    // A path takes the headers of every rule it matches. No header is in two rules, so their order
    // is of no matter; the deployment reads them back from the site.
    headers: [
      {
        glob: '**',
        headers: {
          'Content-Security-Policy': "frame-ancestors 'none'",
          'X-Content-Type-Options': 'nosniff',
        },
      },
      {
        // Named by a hash of their content.
        glob: '/assets/**',
        headers: { 'Cache-Control': 'public, max-age=31536000, immutable' },
      },
      {
        // The page names those files: kept an hour, as Hosting does by default, it would ask for
        // files of a version that is gone.
        regex: String.raw`^/(index\.html)?$`,
        headers: { 'Cache-Control': 'no-cache' },
      },
    ],
    rewrites: [{ glob: '/api/**', run: { serviceId: api.name, region: api.region } }],
  };
}
