# Seguridad de la API: checklist de despliegue

Este cambio cierra tres huecos sin autenticación de las funciones de `api/`:

| Endpoint | Antes | Ahora |
|---|---|---|
| `api/push/send` | Cualquiera podía lanzar el envío a **todos** los dispositivos, `?test=1` (notificación de prueba a todos) y `?debug=1` (volcado de horarios). | El envío completo, `test` y `debug` exigen `Authorization: Bearer $CRON_SECRET`. Sin esa cabecera solo existe `POST {endpoint}`, que procesa **un único dispositivo** (el que posee ese endpoint de push). |
| `api/push/notify` | Cualquiera podía mandar texto libre a cualquier `userId`. Solo leía Edge Config y usaba `VITE_VAPID_PUBLIC_KEY`. | Exige sesión de Supabase válida **y** amistad aceptada con el destinatario. El texto lo compone el servidor según `kind`. Lee dispositivos de Supabase Storage (`push-dedup/state/`) + Edge Config heredado, y usa `VAPID_PUBLIC_KEY`. |
| `api/sync` | Leía/sobrescribía los ajustes de un usuario con solo el SHA-256 de su email. | Exige sesión de Supabase; la clave (`settings_<sha256(email)>`, la misma de antes) se calcula en el servidor a partir del email verificado. El cliente agrupa cambios (2 s) y no reenvía los ajustes recién cargados. |

## Lo que tienes que hacer tú (en este orden)

1. **Genera un secreto** (una sola vez):
   ```bash
   openssl rand -hex 32
   ```
2. **Vercel** → proyecto `al-nour-islamic-app` → *Settings* → *Environment Variables* → añade
   `CRON_SECRET` = ese valor, en **Production** (y Preview si usas previews).
   Vercel Cron enviará `Authorization: Bearer <CRON_SECRET>` automáticamente al cron diario de `vercel.json`.
3. **GitHub** → repo `itzSecretProject/al-nour-islamic-app` → *Settings* → *Secrets and variables* → *Actions* →
   *New repository secret* → `CRON_SECRET` = **el mismo valor**.
   El workflow `.github/workflows/prayer-push.yml` ya lo envía como cabecera.
4. Comprueba que en Vercel siguen existiendo (ya deberían): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`,
   `VITE_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `EC_ID`, `EC_READ_TOKEN`, `VERCEL_API_TOKEN`
   (y `VERCEL_TEAM_ID` si aplica). `VITE_VAPID_PUBLIC_KEY` ya no la usa ningún endpoint.
5. Sube el cambio del workflow a `main` (la cabecera extra es inofensiva para el código antiguo).
6. Despliega con la CLI de Vercel (`vercel --prod`).

> ⚠️ Si despliegas **sin** `CRON_SECRET` en Vercel, `/api/push/send` rechaza (401) el cron y GitHub
> Actions y **no salen notificaciones de rezo** hasta que lo añadas y vuelvas a desplegar.

## Comprobación tras desplegar

```bash
curl -s https://al-nour-islamic-app.vercel.app/api/push/send            # → 401 Unauthorized
curl -s -H "Authorization: Bearer $CRON_SECRET" https://al-nour-islamic-app.vercel.app/api/push/send   # → {"ok":true,...}
```
En GitHub → *Actions* → *Prayer push trigger*, la siguiente ejecución debe terminar sin errores de `curl`.

## Cambios de comportamiento

- La sincronización de ajustes en la nube ahora va ligada a la **cuenta de Supabase** (Comunidad).
  El inicio de sesión local antiguo (guardado solo en el navegador) ya no sube ajustes a la nube.
- Clientes con la versión anterior en caché: su llamada antigua a `/api/push/send` y a `/api/push/notify`
  recibe 401 (inofensivo) hasta que el service worker se actualice.
