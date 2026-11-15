# Madriguera Goblin

Herramientas para organizarse con TDAH. La pantalla principal, **Ahora**, muestra un solo paso
y elige por ti cuál toca. Todo funciona sin IA (modo básico) y mejora con ella.

## Qué incluye

- **Ahora**: un paso cada vez, con cronómetro. «Ahora no» manda la tarea al final sin penalizar.
- **Tareas**: lista con el Desmenuzador (parte una tarea en trozos), prioridad, edición y deshacer.
- **Herramientas**: vaciar la cabeza, estimar tiempos (aprende de tus cronómetros), reescribir un
  texto, leer el tono de un mensaje y proponer qué cocinar.
- **Botín y rangos**: se paga una sola vez por tarea; los rangos desbloquean colores.
- **Datos**: copia de seguridad en archivo. Publicada en claude.ai, se guarda en la cuenta del usuario.

## Dos formas de usarla

| | IA | Datos |
|---|---|---|
| Página publicada en claude.ai | Claude, con la cuenta de quien la abre. Sin clave. | En su cuenta: le siguen entre dispositivos. |
| Archivo `index.html` suelto | Opcional, con una API key de Anthropic. | En ese navegador. Copia manual. |

El archivo suelto no carga nada de internet y su política de seguridad solo permite conectar con
`api.anthropic.com`. La clave se olvida al cerrar la pestaña salvo que se marque «Recordar».

## Comandos (desde la raíz del repo)

```bash
npm install
npm run dev:madriguera     # desarrollo
npm test                   # tests de la lógica y de la capa de IA
npm run build:madriguera   # genera dist-madriguera/index.html (un solo archivo)
                           # y dist-madriguera/artifact.html (versión para claude.ai)
```

## Estructura

```
madriguera/src/
  core/      lógica pura y probada: tareas, botín, rangos, trocear, estimar, recetas, tono, datos, colores
  ai/        proveedores de IA (API key o página de claude.ai), lectura y validación de respuestas
  ui/        pantallas y estado de la app
  platform.ts  almacenamiento, sincronización y descarga de archivos
```
