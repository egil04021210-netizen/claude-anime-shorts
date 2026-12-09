# Subir a YouTube (Shorts) desde el proyecto

`tools/subir_youtube.py` sube el video terminado con la **API oficial de YouTube**, le pone título, descripción y etiquetas sacados del guion, y puede programar la hora de publicación. También muestra cómo va el canal (`--canal`).

## 1. Configuración (una sola vez, unos 10 minutos)
1. Entra en **console.cloud.google.com** con la cuenta de Google de tu canal y crea un proyecto (por ejemplo "cuentos-shorts").
2. **APIs y servicios → Biblioteca:** busca **YouTube Data API v3** y pulsa **Habilitar**.
3. **APIs y servicios → Pantalla de consentimiento de OAuth** (Google Auth Platform):
   - Tipo **Externo**, nombre de la app "cuentos-shorts" y tu correo.
   - En **Usuarios de prueba** agrega tu propio correo de Google.
4. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**:
   - Tipo **App de escritorio**.
   - Descarga el JSON.
5. Guarda el JSON con este nombre exacto: `C:\Users\<tú>\.claude-anime-shorts\youtube\client_secret.json`
   - Está fuera del proyecto a propósito: **nunca debe subirse a GitHub**. El `.gitignore` también lo bloquea.
6. Instala las librerías:
   ```
   python -m pip install google-api-python-client google-auth-oauthlib
   ```
7. Primera vez:
   ```
   python tools/subir_youtube.py --canal
   ```
   Se abre el navegador. Elige tu canal y acepta. Google avisará "app no verificada" porque es tu propia app: entra en **Configuración avanzada → Ir a cuentos-shorts**. El permiso queda guardado en `token.json`, en la misma carpeta.

## 2. Uso
```
python tools/subir_youtube.py cuento --para-ninos --prueba        # ver qué se subiría, sin subir
python tools/subir_youtube.py cuento --para-ninos                 # sube en PRIVADO para revisarlo en YouTube Studio
python tools/subir_youtube.py cuento --para-ninos --programar "2026-12-20 19:00"   # se publica solo a esa hora (Ecuador)
python tools/subir_youtube.py cuento --no-para-ninos --privacidad publico
python tools/subir_youtube.py --canal                             # suscriptores, vistas y últimos videos
```
Todo en uno, al final del render:
```
python tools/hacer_video.py cuento --estilo vangogh --subtitulos --subir privado --para-ninos
```
- **`--para-ninos` / `--no-para-ninos` es obligatorio.** YouTube exige declarar si el video está dirigido a niños (ley COPPA). Si el cuento es para niños, márcalo: eso desactiva los comentarios y los anuncios personalizados en ese video.
- El título por defecto es "<título del guion> | Cuento animado #Shorts". La descripción lleva el cuento completo y unas etiquetas.
  - Para cambiarlos, crea `stories/<nombre>/youtube.json` con `{"title": "...", "description": "...", "tags": [...]}`.
- **`--miniatura 30`** pone como miniatura el fotograma del segundo 30. Necesita un canal verificado por teléfono. En los Shorts casi no se ve.
- Cada subida queda anotada en `out/<nombre>/youtube.json`, con el enlace.

## 3. Límites que conviene conocer
- **Recomendación: sube siempre en privado primero**, revisa en YouTube Studio y publica desde ahí, o usa `--programar`.
- **Videos bloqueados en privado.** La documentación de Google se contradice:
  - Algunas páginas dicen que los videos subidos por API desde proyectos **no auditados** creados después del 28-jul-2020 se quedan **bloqueados en privado** hasta pasar una auditoría de YouTube.
  - La página de referencia más reciente dice lo contrario.
  - Si te pasa: sube ese video a mano desde YouTube Studio, o pide la auditoría con el formulario "YouTube API Services - Audit and Quota Extension".
- **Cuota diaria:** la cuota por defecto alcanza para unas pocas subidas al día por proyecto. Un canal de cuentos no la agota.
- **Permiso que caduca:** mientras la app esté en modo "Prueba", Google caduca el permiso cada 7 días. El script vuelve a abrir el navegador cuando pasa; solo aceptas otra vez.
- La subida necesita internet y la hace tu PC. Claude no sube videos por su cuenta: el comando lo ejecutas tú.

## 4. Por qué no usamos la skill "youtube-studio" de openclaw
La revisamos (subir, estadísticas, comentarios, ideas), pero no encaja con este proyecto:
- Usa `process.env.HOME`, que en Windows no existe, así que falla al buscar sus credenciales.
- Sus ideas y respuestas a comentarios requieren una API de pago (OpenRouter).
- Su documentación da una cuota diaria de 1 000 000 unidades; la real por defecto es mucho menor.
- No sabe nada de nuestros cuentos.

Tomamos la idea (subir con OAuth, programar, ver el canal) y la escribimos en Python, para Windows y en español.
