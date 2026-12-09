# Publicar en YouTube, Facebook, Instagram y TikTok

```
python tools/publicar.py cuento --para-ninos --prueba     # revisa todos los textos, no publica nada
python tools/publicar.py cuento --para-ninos              # pregunta una vez y publica en todas
python tools/publicar.py cuento --no-para-ninos --programar "2026-12-20 19:00"
python tools/hacer_video.py cuento --estilo vangogh --subtitulos --publicar youtube,facebook,instagram,tiktok --para-ninos
```

| Plataforma | ¿Automático? | Cómo |
|---|---|---|
| YouTube Shorts | Sí | API oficial (`subir_youtube.py`, guía en `YOUTUBE.md`). Se puede programar. |
| Facebook (Reel de tu Página) | Sí | Reels Publishing API de Meta (`subir_meta.py`). Se puede programar (de 20 min a 29 días). |
| Instagram (Reel) | Sí | Content Publishing API de Meta, con el video subido directo desde tu PC. **No se puede programar por API**: con `--programar`, Instagram se salta y lo publicas ese día con `--solo instagram`. |
| TikTok | **Último clic a mano** | La API de TikTok solo publica en **privado** mientras la app no pase una auditoría de TikTok. El comando deja listos el video y el texto, abre la carpeta y TikTok Studio: arrastras, pegas y publicas (o programas). |

Todos los textos (título, descripción, hashtags y **crédito al autor**) salen del guion y de `stories/<nombre>/publicar.json`:
```json
{ "autor": "Pablo Palacio", "obra": "Un hombre muerto a puntapiés", "fuente": "1927",
  "permiso": "dominio público", "hashtags": ["#Loja", "#LiteraturaEcuatoriana"] }
```
**En adaptaciones, llena siempre `autor`, `obra` y `permiso`.** Si la obra no es de dominio público, guarda la autorización escrita del autor o sus herederos antes de publicar.

## 1. Conectar Facebook e Instagram (una sola vez, unos 15 minutos)
1. **Instagram profesional, vinculado a tu Página.**
   - En Instagram: Configuración → Tipo de cuenta → cámbiala a **Creador** o **Empresa**.
   - Después vincúlala a tu Página de Facebook (Página → Configuración → Cuentas vinculadas → Instagram).
2. **Crea una app de Meta.**
   - Entra en **developers.facebook.com** → Mis apps → **Crear app** → caso de uso para administrar Páginas e Instagram (tipo **Negocio**).
   - Déjala en **modo Desarrollo**: así solo la usas tú, con tus propias cuentas, y no necesita revisión de Meta.
3. **Saca un token** en **Herramientas → Explorador de la API Graph**:
   - Elige tu app → "Token de acceso de usuario".
   - Agrega estos permisos: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `business_management`.
   - Pulsa **Generar token**, acepta con tu cuenta y copia el token.
4. En tu app → **Configuración → Básica**: copia el **App ID** y el **App secret**.
5. En PowerShell, dentro de `proyecto`:
   ```
   python -m pip install requests
   python tools/subir_meta.py --configurar
   ```
   Pega el App ID, el secret y el token; al pegar no se ve nada, es normal. Luego elige tu Página.
   - El script canjea el token por uno de Página **que no caduca** y lo guarda en `C:\Users\<tú>\.claude-anime-shorts\meta.json`, fuera del proyecto. Ese archivo nunca va a GitHub.
   - El App secret no se guarda en ningún lado.

## 2. Límites
- **Facebook:** hasta 30 Reels por API cada 24 horas.
- **Instagram:** la cuenta debe ser profesional. La API no programa.
- **TikTok:** para publicar en público por API hay que registrar una app en developers.tiktok.com y pasar su auditoría, que pide un producto con página web. Sin auditoría, todo lo publicado queda en privado. Para un canal personal, el último clic a mano es lo más simple.
- **Para niños (COPPA):** solo YouTube lo pide por API, pero aplica el mismo criterio en todas las redes. Si el cuento es para niños, revisa la configuración de audiencia en Meta y TikTok.
- **Contenido sintético:** los videos son animación evidente, no realista; aun así, la descripción dice que la narración es una voz sintética.
- **Claude no publica por su cuenta:** los comandos los ejecutas tú, y piden confirmación antes de publicar (salvo `--si`).
