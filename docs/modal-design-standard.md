# Estándar visual para modales

Basado en `AppointmentModal.tsx`, este estándar guía formularios, selectores, previsualizaciones y confirmaciones. Cada tipo conserva los controles que necesita su flujo.

## Estructura

- Usar `Modal` cuando sea compatible. Proporcionar `titleId` y un título orientado a la tarea. El icono y la descripción son opcionales.
- Cuando haya acciones, agruparlas en `footer` y dar mayor énfasis a la principal. El contenedor ya separa el encabezado y el pie con bordes.
- En móvil, considerar `mobileSheet` para presentar el modal desde abajo. El cuerpo se desplaza y el pie permanece visible.

## Jerarquía y contenido

- Agrupar controles relacionados en secciones breves y en orden de uso.
- Etiquetar cada campo de forma visible. Marcar requisitos junto a su etiqueta y reservar texto auxiliar para información útil.
- Mantener etiquetas compactas, campos legibles y espaciado uniforme. Evitar que controles de tipos distintos aparenten ser equivalentes si tienen distinta importancia.
- Mostrar estados de carga, error, vacío y éxito en el contexto de la tarea, con una forma clara de recuperarse cuando corresponda.
- Reducir controles redundantes y conservar todos los datos y decisiones requeridos para completar el flujo.

## Interacción y accesibilidad

- La acción principal debe tener el mayor énfasis visual. Las acciones destructivas deben identificarse con color y texto explícitos.
- Los controles seleccionados deben diferenciarse claramente de los inactivos.
- Mantener etiquetas asociadas a campos, nombres accesibles en botones de solo icono y foco visible por teclado.
- Para confirmaciones destructivas, usar `role="alertdialog"` y describir la consecuencia antes de confirmar.
- Respetar estados ocupados y deshabilitados para evitar envíos o cierres inconsistentes.

## Adaptación por tipo

- Formularios: priorizar el recorrido de entrada, agrupar opciones avanzadas junto a su campo y mantener guardado/cancelación en el pie.
- Confirmaciones: explicar objeto y consecuencia, presentar cancelar y confirmar con orden y énfasis consistentes.
- Previsualizaciones: dar prioridad al contenido y mantener acciones de abrir, descargar o cerrar fáciles de localizar.
- Selectores de alcance: presentar las opciones con descripciones comparables y una selección inequívoca.

## Restricciones de implementación

- Preservar props, contratos, validaciones, persistencia y handlers existentes.
- Cambiar distribución o presentación solo si las capacidades del flujo siguen disponibles.
- No modificar el modal base para compensar un caso individual sin revisar sus consumidores.
- Al modificar componentes, verificar TypeScript y revisar los cambios de cada archivo.
