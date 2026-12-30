# SITH — Frontend (rrhh-frontend)

Interfaz web del Sistema de Talento Humano del Hospital Provincial Verdi Cevallos Balda (HPVCB). Consume la API de [`rrhh-backend`](../rrhh-backend) para la gestión de personal, acciones de personal con firma electrónica, permisos y vacaciones con flujo de aprobación, y asistencia biométrica.

## Stack

- React 19 + Vite
- Tailwind CSS v4 (CSS-first, sin `tailwind.config.js`)
- React Router v7 (rutas por rol: servidor, jefe de área, gerente, UATH, administrador)
- `axios` para la API, `framer-motion` para animaciones, `recharts` para gráficos
- `sweetalert2` para confirmaciones/alertas, `xlsx-js-style` para exportar reportes a Excel

## Estructura

```
src/
  App.jsx             definición de rutas (quién puede abrir cada una: shared/auth/accesoRutas.js)
  features/           un módulo de negocio por carpeta (pages, components, hooks), entre ellos:
    acciones/         acciones de personal (solicitud, firma electrónica, recepción)
    auth/             login y contexto de sesión
    biometricos/      asistencia diaria, marcaciones, dispositivos
    permisos/         permisos y vacaciones (bandejas, reportes, cronograma)
    dashboard/        panel de indicadores
    auditoria/, distributivo/, firmantes/, notificaciones/
  shared/             componentes de layout, autenticación/autorización de rutas, utilidades comunes
test/                 pruebas de los contratos críticos del cliente (acceso por rol, credenciales, etc.)
```

## Requisitos

- Node.js 18+
- La API de `rrhh-backend` corriendo y accesible

## Configuración

La URL de la API se define por variable de entorno (`VITE_API_URL`), en `.env.development` y `.env.production`. No contienen secretos: es la URL pública de la API.

## Uso

```bash
npm install
npm run dev        # servidor de desarrollo, por defecto en :5173
npm run build       # build de producción (carpeta dist/)
npm run preview     # sirve el build de producción localmente
```

### Calidad

```bash
npm run lint    # ESLint
npm test        # pruebas (Node test runner)
```

## Documentación adicional

- Decisiones de arquitectura (ADRs) y bitácora de fases: `../SITH-UX-2.0/`
- Guía técnica y manual de usuario del sistema completo: `../docs/`
