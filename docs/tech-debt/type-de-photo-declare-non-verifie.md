# Le type d'une photo envoyée est cru sur parole

Ouverte par la revue CodeRabbit de la PR #91 (rules du back).

## Constat

`ShelfPhoto.of(bytes, mediaType)` et `ShelfPhotoThumbnail.of(bytes, mediaType)`
(`libs/recognition/domain`) comparent le type **déclaré** par l'envoi à leur liste fermée, sans lire
les octets. Un fichier quelconque étiqueté `image/jpeg` est donc accepté, stocké, puis resservi par
`GET /api/shelf-photos/:id/photo` ou `/thumbnail` sous ce type. L'en-tête `X-Content-Type-Options: nosniff`, posé sur toute
réponse de l'API, empêche au moins le navigateur d'en deviner un autre.

## Pourquoi on a reporté

Usage personnel, un seul propriétaire qui envoie ses propres photos. Le VLM refuse ce qui n'est
pas une image, mais après coup : la photo est déjà stockée, et les routes la resservent depuis le
bucket. La faille relevée l'a été en relisant une rule, pas sur un incident.

## Ce qu'il faudrait faire

Vérifier la signature des octets (les premiers octets de JPEG, PNG, WebP, HEIC) dans les deux
value objects, à côté de leur liste fermée, avec un cas de spec par format.

## À reprendre quand

L'API s'ouvre à un second utilisateur, ou une photo stockée se révèle ne pas être une image.
