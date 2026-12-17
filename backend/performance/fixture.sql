-- Esquema mínimo inferido. Solo se ejecuta en un clúster desechable.
CREATE TABLE usuarios (
  id_usuario serial PRIMARY KEY, nombre text NOT NULL, correo text UNIQUE NOT NULL,
  clave_hash text NOT NULL, perfil text NOT NULL, opciones_menu jsonb DEFAULT '[]',
  saldo_virtual numeric(14,2) NOT NULL DEFAULT 1000, activo boolean DEFAULT true,
  creado_en timestamptz DEFAULT now(), actualizado_en timestamptz DEFAULT now()
);
CREATE TABLE eventos_deportivos (
  id_evento serial PRIMARY KEY, deporte text NOT NULL, competencia text NOT NULL,
  equipo_local text NOT NULL, equipo_visitante text NOT NULL, fecha_inicio timestamptz NOT NULL,
  marcador_local integer, marcador_visitante integer, resultado text,
  cuota_local numeric(8,2) NOT NULL, cuota_empate numeric(8,2) NOT NULL,
  cuota_visitante numeric(8,2) NOT NULL, estado text DEFAULT 'PROGRAMADO',
  creado_en timestamptz DEFAULT now(), actualizado_en timestamptz DEFAULT now()
);
CREATE TABLE apuestas (
  id_apuesta serial PRIMARY KEY, id_usuario integer NOT NULL REFERENCES usuarios,
  tipo text NOT NULL, monto numeric(14,2) NOT NULL, cuota_total numeric(14,4) NOT NULL,
  premio_potencial numeric(14,2) NOT NULL, estado text NOT NULL,
  fecha_creacion timestamptz DEFAULT now(), fecha_liquidacion timestamptz
);
CREATE TABLE detalle_apuestas (
  id_detalle serial PRIMARY KEY, id_apuesta integer NOT NULL REFERENCES apuestas,
  id_evento integer NOT NULL REFERENCES eventos_deportivos,
  seleccion text NOT NULL, cuota_fijada numeric(8,2) NOT NULL, estado text NOT NULL
);
CREATE INDEX ON apuestas(id_usuario,fecha_creacion DESC);
CREATE INDEX ON detalle_apuestas(id_apuesta);
CREATE INDEX ON detalle_apuestas(id_evento);

INSERT INTO eventos_deportivos
  (deporte,competencia,equipo_local,equipo_visitante,fecha_inicio,cuota_local,cuota_empate,cuota_visitante)
SELECT 'Fútbol', 'Liga de pruebas', 'Deportivo '||i, 'Atlético '||(101-i),
       now()+i*interval '1 hour', 2, 3.25, 3.50
FROM generate_series(1,100) i;
