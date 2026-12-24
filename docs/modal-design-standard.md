# Estándar visual para modales

Basado en `AppointmentModal.tsx`, este estándar guía formularios, selectores, previsualizaciones y confirmaciones. Cada tipo conserva los controles que necesita su flujo.

## Estructura

- Usar `Modal` como contenedor común cuando sea compatible, con título orientado a la tarea e icono reconocible.
- Mantener encabezado y pie diferenciados por bordes finos. El pie agrupa la acción principal al final y deja las acciones secundarias cercanas.
- En móvil, permitir que el contenido se adapte al ancho disponible y que el cuerpo desplazable conserve visibles las acciones importantes.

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
- Los diálogos de confirmación destructiva deben exponer semántica de alerta y describir la consecuencia antes de confirmar.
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
- Verificar TypeScript y revisar el diff de cada archivo modificado.
