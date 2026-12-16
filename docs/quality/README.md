# Calidad de software

```bash
npm --prefix backend run lint:eventos
npm --prefix backend run lint:apuestas
```

Se conservan ambas configuraciones por responsable. `lint` equivale a `lint:apuestas`, con un alcance parcial; no representa revisión de todos los archivos.

- [Índice histórico](historical/README.md).
- [Resultados de reorganización](../testing/REORGANIZATION_VALIDATION.md).
- [Evidencias SonarQube](../evidence/sonarqube/README.md).

No se ejecuta SonarScanner en esta reorganización. Sus resultados anteriores y las puertas de calidad de distintas fechas no certifican el estado actual. Los nuevos `.scannerwork` y reportes de cobertura quedan ignorados por Git; los registros antiguos están archivados fuera de esas carpetas generadas.
