# Sistema de diseño

Dirección: plataforma deportiva sobria, con jerarquía tipográfica y filas de encuentros. Se aplicaron las Skills instaladas UI UX Pro Max, Frontend Design y Web Design Guidelines. Las búsquedas deportivas de UI UX Pro Max propusieron un estilo vibrante; se descartó ese aspecto por contradecir la paleta y sobriedad solicitadas, conservando las recomendaciones de accesibilidad e interacción.

## Tokens

Fuente de verdad: `frontend/src/styles.css`.

| Token | Valor / función |
| --- | --- |
| Fondo | `#121615` grafito |
| Superficie | `#191e1c` |
| Elevación | `#202723` |
| Acento | `#67d9aa` esmeralda |
| Texto | `#eef1ed` |
| Secundario | `#a0aaa4` |
| Divisor | `#2b332e` |
| Error | `#efa3a3` |
| Advertencia | `#e8c383` |
| Tipografía | Manrope Variable, alojada localmente |
| Radios | 4–8 px; diálogo 10 px |
| Espaciado | Base 8 px, adaptación móvil de 18–25 px |
| Breakpoints | 640, 900, 1200 y 1500 px |
| Interacción | 180–200 ms; movimiento reducido respetado |

## Componentes

Button ofrece variantes primaria, secundaria, ghost y destructiva. Modal usa Radix Dialog. DataForm integra validación Zod y React Hook Form. PageHead, State y Badge resuelven jerarquía y estados comunes. EventRows compone lista deportiva y selectores de cuota. El cupón muestra selección, cuota vigente, monto y premio potencial.

El campo geométrico es una ilustración CSS decorativa de identidad deportiva; no representa un encuentro real. No hay imágenes externas ni estadísticas inventadas.

Tablas con desplazamiento horizontal local, navegación móvil desplegable y cupón apilado debajo de eventos evitan reducir el escritorio a escala. Los iconos provienen de Lucide. Cifras usan Intl y números tabulares.

Referencias de implementación: [shadcn/ui Button](https://ui.shadcn.com/docs/components/button), [Vite](https://vite.dev/guide/). Las reglas de revisión se leyeron del snapshot local de Web Design Guidelines.
