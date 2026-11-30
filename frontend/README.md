# Memora

## Visión general del proyecto
Memora es una aplicación **React Native** (usando Expo) que permite a los usuarios gestionar objetos y reservas a través de una interfaz amigable y accesible. Incluye dos tipos de usuarios:
- **Administrador**: Acceso completo para crear, editar y eliminar habitaciones y reservas.
- **Huésped**: Visualiza su reserva y objetos asociados.

La aplicación incorpora un asistente de IA por voz que permite interactuar sin necesidad de usar el teclado, manteniendo la accesibilidad para lectores de pantalla.

## Funcionalidades principales
- **Login** con credenciales de administrador o huésped.
- **Panel de administrador** para gestionar habitaciones y reservas.
- **Perfil de usuario** con preferencias y edición de datos.
- **Asistente de IA** integrado en un botón flotante que muestra mensajes dentro del propio badge.
- **Accesibilidad**: uso de iconos en lugar de flechas textuales, foco en el botón de asistente, tamaños de fuente mínimos de 15 px.

## Requisitos y configuración
- Puedes acceder a memora directamente en su url: https://memora-frontend-chi.vercel.app/ o descargar el proyecto

### Prerrequisitos
- Node.js (>= 18) y npm o pnpm.
- Expo CLI (`npm i -g expo-cli`).
- Un proyecto de Supabase (URL y KEY) configurado en un archivo **.env** en la raíz del proyecto.

### Instalación
```bash
# Clonar el repositorio (si aún no lo tienes)
git clone <url-del-repositorio>
cd memora/frontend

# Instalar dependencias
pnpm install   # En Windows, los comandos de instalación de paquetes se ejecutan fuera del sandbox
```

### Variables de entorno
Crea un archivo `.env` en la raíz del proyecto con las siguientes claves (usa tus propios valores de Supabase):
```dotenv
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```
> **Nota**: No incluyas credenciales reales en el repositorio.

## Ejecutar la aplicación
```bash
# Iniciar el servidor de desarrollo
expo start

# Opciones de ejecución
expo run:web      # Ejecutar en el navegador
expo run:android  # Ejecutar en un dispositivo Android o emulador
expo run:ios      # Ejecutar en iOS (requiere macOS)
```

### Navegación básica
1. **Pantalla de login** – Inicia sesión con las credenciales proporcionadas.
2. **Panel de administrador** – Acceso mediante *admin@gmail.com* / `123456`.
3. **Vista de huésped** – Acceso mediante *huesped@gmail.com* / reserva `R1`.
4. **Asistente de IA** – Pulsa el botón flotante (micrófono) para interactuar con la voz. Los mensajes aparecen dentro del mismo badge.

## Credenciales de ejemplo
| Tipo | Email | Contraseña | Reserva |
|------|-------|------------|---------|
| Administrador | `admin@gmail.com` | `123456` | N/A |
| Huésped | `huesped@gmail.com` | N/A | `R1` |

## Guía de estilo y accesibilidad
- **Idioma**: La aplicación se renderiza con `<html lang="es">`.
- **Tamaño de fuente mínimo**: 15 px en todos los componentes, incluidas guías espaciales e inputs.
- **Iconos**: Todas las flechas que no son iconos se sustituyeron por `MaterialIcons` (por ejemplo, `arrow-back`). Los iconos tienen `accessible={false}` para no interferir con lectores de pantalla.
- **Botón de asistente IA**: Se ha colocado como primer foco del tabulador y su badge muestra los mensajes del asistente.


