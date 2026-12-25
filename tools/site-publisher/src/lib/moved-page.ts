/**
 * The page left at the old address of the app (specs/005-authentication, FR-017). It leads to the
 * same screen of the new one: the screen is in the fragment (`#/historique/<id>`), which only a
 * script can carry over. Without a script, the link is there.
 */
export function movedPage(origin: string): string {
  const url = URL.parse(origin);
  if (url?.protocol !== 'https:' || url.origin !== origin) {
    throw new TypeError(`${JSON.stringify(origin)} is not an https origin`);
  }

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>L’application a changé d’adresse</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script>
      location.replace('${origin}/' + location.hash);
    </script>
  </head>
  <body>
    <p>L’application a changé d’adresse\u00A0: <a href="${origin}/">${origin}/</a></p>
    <p lang="en">The app has moved: <a href="${origin}/">${origin}/</a></p>
  </body>
</html>
`;
}
