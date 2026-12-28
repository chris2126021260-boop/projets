# Allô

Une IA avec son propre numéro de téléphone. Le matin, elle t'appelle, te donne l'heure, la météo et ta liste,
puis elle répond à tes questions. Tu peux aussi l'appeler.

![La page de réglages, un appel qui sonne, une conversation](images/apercu.png)

- **Elle insiste** : sans réponse, elle rappelle deux fois, à 3 minutes d'intervalle. Un répondeur ne compte pas.
- **Elle comprend** « rappelle-moi dans dix minutes », « mets mon réveil à 6 h 45 », « ajoute le pain à ma liste ».
- **Elle demande avant d'agir** : rien n'est changé tant que tu n'as pas dit oui. C'est le code qui l'impose, pas l'IA.
- **Elle n'appelle que toi** : ton numéro est le seul qu'elle peut composer, et le seul auquel elle répond.
- **Elle s'essaie gratuitement** dans le navigateur, sans numéro de téléphone.

> Garde un vrai réveil à côté, surtout au début. Un appel peut échouer : panne, réseau, mode « Ne pas déranger ».

## 1. Installer (gratuit, depuis un téléphone)

Il faut un compte [Cloudflare](https://dash.cloudflare.com/sign-up) gratuit et un compte GitHub.

[![Installer sur Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/chris2126021260-boop/projets/tree/main/allo)

Cloudflare demande quelques valeurs. Invente un `MOT_DE_PASSE` d'au moins 10 caractères, mets ton numéro dans
`MON_NUMERO` (`+33612345678`), et laisse `plus-tard` pour les trois valeurs Twilio.

À la fin, ouvre l'adresse en `.workers.dev`, entre ton mot de passe, puis **Essayer ici, sans téléphone**. Avec Chrome,
Allô t'écoute au micro ; dans les autres navigateurs, tu peux écrire.

## 2. Lui donner un numéro (payant)

1. Crée un compte [Twilio](https://www.twilio.com/try-twilio). L'essai gratuit bloque certaines fonctions : il faudra
   sans doute passer au compte payant.
2. Achète un numéro qui gère la voix. Un numéro français demande des justificatifs, et certains types sont réservés
   aux entreprises. Un numéro américain est plus simple, mais chaque minute coûte plus cher.
3. Dans les réglages Voice de Twilio, accepte **Predictive and Generative AI/ML Features** : Allô s'en sert pour
   écouter et parler. Dans **Geo permissions**, vérifie que la France est cochée.
4. Dans Cloudflare, sur la page de ton Worker, ouvre **Settings**, puis **Variables and Secrets**, et remplis
   `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` et `TWILIO_NUMERO`.
5. Sur la page d'Allô, touche **M'appeler maintenant**. Pour pouvoir l'appeler toi aussi, touche **Pouvoir appeler
   Allô moi-même**.

### Combien ça coûte

Tarifs Twilio relevés en décembre 2026, à vérifier avant d'acheter :

| | Numéro français | Numéro américain |
|---|---|---|
| Numéro, par mois | à partir de 1,35 $ | 1,15 $ |
| Appel vers un mobile français, par minute | 0,04 $ | 0,16 $ |
| Voix et écoute (Conversation Relay), par minute | 0,07 $ | 0,07 $ |
| **Deux minutes par matin, 22 jours** | **environ 6 $ par mois** | **environ 11 $ par mois** |

Garde-fous : 5 minutes au plus par appel, 10 appels au plus par jour. Chez Twilio, laisse la recharge automatique
désactivée : une fois le crédit épuisé, plus rien n'est facturé.

## Ce que tu peux changer

Dans **Variables and Secrets**, chez Cloudflare :

| Nom | Effet |
|---|---|
| `ANTHROPIC_API_KEY` | Allô réfléchit avec Claude au lieu de l'IA gratuite de Cloudflare. Facturé à part : un abonnement Claude ne le couvre pas. |
| `APPELS_MAX` | Nombre d'appels par jour (10 par défaut) |
| `FUSEAU` | Fuseau horaire (`Europe/Paris` par défaut) |

## Vie privée et sécurité

- Les conversations ne sont pas enregistrées par Allô. Seul un petit journal est gardé (« Allô t'appelle », « Tu as répondu »).
- Pendant un appel, la voix passe par Twilio, et le texte par Cloudflare ou Anthropic. Ta ville est envoyée à Open-Meteo.
- Les clés restent dans les secrets Cloudflare. **Ne les mets jamais dans GitHub.**
- Les demandes de Twilio sont vérifiées par signature, et chaque appel a une adresse à usage unique.
- Un numéro d'appelant peut être imité. Quelqu'un qui le ferait pourrait entendre ta liste ou changer ton réveil, rien de plus.
  Si ça te gêne, ne touche pas **Pouvoir appeler Allô moi-même**.

## Pour les curieux

Un seul Worker Cloudflare, sans dépendance. `npm test` simule Twilio, la météo et l'IA : aucun compte nécessaire.

| Fichier | Rôle |
|---|---|
| `src/standard.js` | L'horloge, les appels, les réglages |
| `src/conversation.js` | Le déroulé d'un appel |
| `src/actions.js` | Ce que l'IA a le droit de proposer |
| `src/cerveau.js` | Les consignes et le choix de l'IA |
| `src/twilio.js` | Le téléphone |
| `src/page.js` | La page de réglages |

L'idée vient de [CallMe](https://github.com/ZeframLou/call-me) de ZeframLou (licence MIT), qui fait téléphoner Claude Code
depuis un ordinateur. Allô est réécrit pour tourner en ligne, sans ordinateur allumé. Météo : [Open-Meteo](https://open-meteo.com/).

Licence MIT.
