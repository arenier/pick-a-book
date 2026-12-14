# Le type d'une photo envoyée est cru sur parole

Ouverte par la revue CodeRabbit de la PR #91 (rules du back).

## Constat

`ShelfPhoto.of(bytes, mediaType)` (`libs/recognition/domain`) compare le type **déclaré** par
l'envoi à sa liste fermée, sans lire les octets. Un fichier quelconque étiqueté `image/jpeg` est
donc accepté, stocké, puis resservi par `GET /shelf-photos/:id/photo` sous ce type, sans en-tête
`X-Content-Type-Options: nosniff`.

## Pourquoi on a reporté

Usage personnel, un seul propriétaire qui envoie ses propres photos ; le VLM refuse de toute façon
ce qui n'est pas une image. La faille relevée l'a été en relisant une rule, pas sur un incident.

## Ce qu'il faudrait faire

- Vérifier la signature des octets (les premiers octets de JPEG, PNG, WebP, HEIC) dans le value
  object, à côté de la liste fermée, avec un cas de spec par format.
- Servir les images avec `X-Content-Type-Options: nosniff`, sur la frontière HTTP.

## À reprendre quand

L'API s'ouvre à un second utilisateur, ou une photo stockée se révèle ne pas être une image.
