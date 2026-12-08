# SocialRadar CRM

CRM interno para la captación de organizadores de eventos de baile de Social Radar. Centraliza las cuentas de Instagram de la escena (organizadores, DJs, academias, salas, artistas…), organiza el contacto con ellas en iniciativas y registra notas y seguimientos de cada conversación.

Es una herramienta de uso interno para un solo equipo, no un producto multiusuario.

## Stack

- **Next.js 16** (App Router, Server Components y Server Actions) con **React 19** y **TypeScript**
- **Supabase** (Postgres) como base de datos, con el esquema versionado en `supabase/migrations/`
- **Tailwind CSS 4** y **shadcn/ui** (Radix UI; Base UI solo para el combobox)
- **TanStack Virtual** para virtualizar la tabla de contactos
- **Zod** para validar las definiciones de campos, las iniciativas y los seguimientos

## Funcionalidades

- **Tabla de contactos.** Tabla virtualizada con edición en línea, columnas personalizables (texto, número, fecha, selección simple y múltiple…), búsqueda, ordenación, selección múltiple y borrado en bloque.
- **Filtros.** Constructor de filtros por campo con operadores según el tipo (contiene, es, mayor que, entre fechas…). Los filtros se guardan en la URL, así que una vista filtrada se puede compartir o guardar como enlace.
- **Iniciativas.** Cada campaña de captación es una iniciativa con sus propios contactos, campos y fases. Un mismo contacto puede estar en varias iniciativas con datos distintos en cada una.
- **Seguimientos.** Tareas con fecha por contacto e iniciativa. Las vencidas se marcan con color, y se pueden crear y completar en bloque.
- **Notas.** Historial de interacciones por contacto (canal, fecha, título y texto), con vista por iniciativa o global.
- **Ficha de contacto.** Diálogo con los datos del contacto, sus notas y sus seguimientos, y enlaces directos a los mensajes de Instagram y WhatsApp.

## Puesta en marcha en local

Requisitos: Node.js 20 o superior y un proyecto de Supabase.

1. Instala las dependencias:

   ```bash
   npm install
   ```

2. Crea `.env.local` a partir de la plantilla y rellena los valores (Supabase → Project Settings → API):

   ```bash
   cp .env.local.example .env.local
   ```

   | Variable | Descripción |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto de Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | Service role key. Solo se usa en el servidor; nunca debe exponerse al navegador |
   | `BASIC_AUTH_USER`, `BASIC_AUTH_PASSWORD` | Credenciales de acceso a la app. Obligatorias en producción; con `npm run dev` son opcionales |

3. Aplica las migraciones de `supabase/migrations/` en orden (`0001` a `0033`), desde el SQL Editor de Supabase o con la CLI de Supabase.

4. Carga los datos de ejemplo (10 cuentas ficticias de `data/example-accounts.csv`):

   ```bash
   npm run seed
   ```

   Para importar otro CSV con el mismo formato (`ig_handle,ig_account_url,type_of_account`):

   ```bash
   npm run seed -- ruta/al/archivo.csv
   ```

5. Arranca el servidor de desarrollo y abre http://localhost:3000:

   ```bash
   npm run dev
   ```

Para comprobar el motor de filtros: `npx tsx scripts/test-filters.ts`.

## Decisiones técnicas

- **Todo el acceso a datos pasa por el servidor.** Las páginas son Server Components y todas las escrituras son Server Actions. El cliente de Supabase (`lib/supabase/server.ts`) usa la service role key e importa `server-only`, así que el build falla si algún componente cliente intenta importarlo. La clave nunca llega al navegador.
- **Basic Auth delante de toda la app.** Es una herramienta interna sin cuentas de usuario, así que `proxy.ts` pide un usuario y una contraseña compartidos antes de servir cualquier página o server action. Si faltan las credenciales en producción, la app rechaza todas las peticiones en lugar de quedar abierta.
- **RLS activado y sin políticas.** Como la app no usa la anon key, todas las tablas tienen RLS activado sin ninguna política (migración `0033`). Así la anon key, que Supabase considera pública, no puede leer ni escribir nada, aunque se filtre.
- **Columnas y campos configurables sin migraciones.** Las columnas de contactos y los campos de cada iniciativa se definen como datos (`contact_columns` y `initiatives.field_defs`), y sus valores se guardan en `jsonb`. Añadir un campo nuevo no requiere tocar el esquema.
- **Filtrado en el cliente.** El volumen de datos es de unos pocos miles de filas, así que la tabla carga los contactos una vez y filtra en memoria con un motor propio (`lib/filters/`). Las respuestas son instantáneas y el estado vive en la URL.
- **Migraciones como historial.** El esquema evoluciona con migraciones SQL numeradas que también migran los datos existentes (renombrados de tablas, cambio de campos de contacto a campos por iniciativa…), en lugar de recrear la base de datos.
